import { Fragment, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { divIcon, type Marker as LeafletMarker, type TileLayer as LeafletTileLayer } from 'leaflet';
import { Circle, CircleMarker, MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import type { Coordinate } from './plans';
import type { CurrentPosition } from './location-services';

export const pin = divIcon({ className: 'fl-business-pin', iconSize: [40, 48], iconAnchor: [20, 45],
  html: '<span class="fl-pin-halo"></span><svg class="fl-pin-body" width="40" height="48" viewBox="0 0 40 48" xmlns="http://www.w3.org/2000/svg"><path d="M20 45S4 28 4 19a16 16 0 1 1 32 0c0 9-16 26-16 26Z" fill="#E3A13B" stroke="#F6F8FB" stroke-width="3"/><circle cx="20" cy="19" r="5" fill="#F6F8FB"/></svg>' });
/** The scoring zones (300 / 800 / 1,500 m) drawn around the pin, labelled like the landing page's rival rings. */
const ZONES: [number, string][] = [[300, '300 m'], [800, '800 m'], [1500, '1,5 km']];
const zoneLabel = (text: string) => divIcon({ className: 'fl-zone-label', iconSize: [56, 20], iconAnchor: [28, 10], html: `<span>${text}</span>` });
export type MapAnalysis = 'idle' | 'loading' | 'done' | 'failed';
const defaultCenter: Coordinate = { lat: -6.9932, lng: 110.4203 };

export default function LocationMap({ point, currentPosition, onPick, analysis = 'idle', thumbnail = false, onEdit }: { point: Coordinate | null; currentPosition?: CurrentPosition | null; onPick?: (point: Coordinate) => void; analysis?: MapAnalysis; thumbnail?: boolean; onEdit?: () => void }) {
  const [failed, setFailed] = useState(false);
  const tiles = useRef<LeafletTileLayer>(null);
  return <div className="fl-map-frame">
    <MapContainer className={thumbnail ? 'fl-map is-thumbnail' : 'fl-map'} center={point ?? defaultCenter} zoom={point ? (thumbnail ? 15 : 16) : 13} minZoom={3} maxZoom={19} scrollWheelZoom={!thumbnail} attributionControl={false}
      // A thumbnail only shows where the plan is; it takes no focus or gestures so it never sits between the user and the form.
      {...(thumbnail ? { dragging: false, keyboard: false, zoomControl: false, doubleClickZoom: false, touchZoom: false, boxZoom: false } : {})}>
      <TileLayer ref={tiles} url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={19} eventHandlers={{ tileerror: () => setFailed(true), tileload: () => setFailed(false) }} />
      <MapInteraction point={point} onPick={onPick} />
      {point && onEdit && <PinButton point={point} onEdit={onEdit} />}
      {currentPosition && <><Circle center={currentPosition.point} radius={currentPosition.accuracy} pathOptions={{ color: '#1B3769', fillColor: '#1B3769', fillOpacity: .1, weight: 1 }} /><CircleMarker center={currentPosition.point} radius={6} pathOptions={{ color: '#F6F8FB', fillColor: '#1B3769', fillOpacity: 1, weight: 2 }} /></>}
      {point && <Zones key={`${point.lat}:${point.lng}:${analysis}`} point={point} analysis={analysis} />}
      {point && (onPick ? <BusinessMarker key={`${point.lat}:${point.lng}`} point={point} onPick={onPick} /> : <Marker position={point} icon={pin} interactive={false} keyboard={false} alt="Pin lokasi usaha" />)}
    </MapContainer>
    {failed && <p className="fl-tile-error" role="status">Peta belum termuat. Periksa koneksi. <button type="button" onClick={() => { setFailed(false); tiles.current?.redraw(); }}>Coba lagi</button></p>}
    <p className="fl-attribution">© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a></p>
  </div>;
}

function MapInteraction({ point, onPick }: { point: Coordinate | null; onPick?: (point: Coordinate) => void }) {
  const map = useMapEvents({ click: (event) => onPick?.({ lat: event.latlng.lat, lng: wrapLng(event.latlng.lng) }) });
  useEffect(() => { if (point) map.setView(point, Math.max(map.getZoom(), 16), { animate: false }); }, [point?.lat, point?.lng, map]);
  return null;
}
export function Zones({ point, analysis }: { point: Coordinate; analysis: MapAnalysis }) {
  const map = useMap();
  const scanning = analysis === 'loading';
  // Pull back far enough to show the 1.5 km zone while the analysis runs.
  useEffect(() => { if (scanning && map.getZoom() > 14) map.setView(point, 14, { animate: true }); }, [scanning, map, point]);
  return <>{ZONES.map(([radius, label], i) => <Fragment key={radius}>
    <Circle center={point} radius={radius} interactive={false} pathOptions={{ className: `fl-zone${scanning ? ' is-scan' : ''}${analysis === 'done' ? ' is-done' : ''} is-z${i}`, color: '#1B3769', weight: i === 0 ? 1.5 : 1, dashArray: '4 6', fillColor: '#1B3769', fillOpacity: i === 0 ? .08 : .03 }} />
    <Marker position={{ lat: point.lat + radius / 111_320, lng: point.lng }} icon={zoneLabel(label)} interactive={false} keyboard={false} />
  </Fragment>)}</>;
}
/**
 * A real button laid over the locked pin. It also shifts the map so the pin sits in the open part of the screen:
 * in the left column, between the menu and the cards.
 */
function PinButton({ point, onEdit }: { point: Coordinate; onEdit: () => void }) {
  const map = useMap();
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    const cards = document.querySelector<HTMLElement>('.is-glass-workspace .fh-map-stack');
    const menu = document.querySelector<HTMLElement>('.is-glass-workspace .fh-header');
    const place = () => {
      map.setView(point, 15, { animate: false });
      if (cards && menu) {
        const frame = map.getContainer().getBoundingClientRect();
        const box = cards.getBoundingClientRect();
        // offsetTop ignores the cards' entrance slide. The tip sits a little under the middle, as the pin rises from it.
        const top = menu.getBoundingClientRect().bottom;
        const bottom = cards.offsetParent ? cards.offsetParent.getBoundingClientRect().top + cards.offsetTop : box.top;
        const size = map.getSize();
        map.panBy([size.x / 2 - (box.left + box.width / 2 - frame.left), size.y / 2 - ((top + bottom) / 2 + 24 - frame.top)], { animate: false });
      }
      const next = map.latLngToContainerPoint(point);
      setAt({ x: next.x, y: next.y });
    };
    const frame = requestAnimationFrame(() => { map.invalidateSize(); place(); });
    map.on('resize', place);
    // The result card arrives after the step loads and makes the cards taller.
    const observer = typeof ResizeObserver === 'undefined' || !cards ? null : new ResizeObserver(place);
    if (cards) observer?.observe(cards);
    return () => { cancelAnimationFrame(frame); map.off('resize', place); observer?.disconnect(); };
  }, [map, point.lat, point.lng]);
  const host = map.getContainer().parentElement;
  if (!at || !host) return null;
  return createPortal(<button type="button" className="fl-pin-edit" style={{ left: at.x, top: at.y }} onClick={onEdit}>
    <span>Ubah titik lokasi<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" /></svg></span>
  </button>, host);
}
function wrapLng(lng: number) { return ((lng + 180) % 360 + 360) % 360 - 180; }
function BusinessMarker({ point, onPick }: { point: Coordinate; onPick: (point: Coordinate) => void }) {
  const marker = useRef<LeafletMarker>(null);
  const map = useMap();
  return <Marker ref={marker} position={point} icon={pin} draggable title="Lokasi usaha, geser untuk memindahkan" alt="Pin lokasi usaha" eventHandlers={{ dragend: () => { const selected = marker.current?.getLatLng(); if (selected) onPick({ lat: selected.lat, lng: wrapLng(selected.lng) }); }, keydown: (event) => { if (event.originalEvent.key === 'Enter') map.panTo(point); } }} />;
}
