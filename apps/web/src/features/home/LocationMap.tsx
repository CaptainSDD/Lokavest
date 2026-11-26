import { useEffect, useRef, useState } from 'react';
import { divIcon, DomEvent, type Marker as LeafletMarker, type TileLayer as LeafletTileLayer } from 'leaflet';
import { Circle, CircleMarker, MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import type { Coordinate } from './plans';
import type { CurrentPosition } from './location-services';

const pin = divIcon({ className: 'fl-business-pin', iconSize: [40, 48], iconAnchor: [20, 45],
  html: '<svg width="40" height="48" viewBox="0 0 40 48" xmlns="http://www.w3.org/2000/svg"><path d="M20 45S4 28 4 19a16 16 0 1 1 32 0c0 9-16 26-16 26Z" fill="#bc3925" stroke="#fff8ea" stroke-width="3"/><circle cx="20" cy="19" r="5" fill="#fff8ea"/></svg>' });
const defaultCenter: Coordinate = { lat: -6.9932, lng: 110.4203 };

export default function LocationMap({ point, currentPosition, onPick }: { point: Coordinate | null; currentPosition: CurrentPosition | null; onPick: (point: Coordinate) => void }) {
  const [failed, setFailed] = useState(false);
  const tiles = useRef<LeafletTileLayer>(null);
  return <div className="fl-map-frame">
    <MapContainer className="fl-map" center={point ?? defaultCenter} zoom={point ? 16 : 13} minZoom={3} maxZoom={19} scrollWheelZoom={false} attributionControl={false}>
      <TileLayer ref={tiles} url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={19} eventHandlers={{ tileerror: () => setFailed(true), tileload: () => setFailed(false) }} />
      <MapInteraction point={point} onPick={onPick} />
      {currentPosition && <><Circle center={currentPosition.point} radius={currentPosition.accuracy} pathOptions={{ color: '#1d3450', fillColor: '#1d3450', fillOpacity: .1, weight: 1 }} /><CircleMarker center={currentPosition.point} radius={6} pathOptions={{ color: '#fff8ea', fillColor: '#1d3450', fillOpacity: 1, weight: 2 }} /></>}
      {point && <BusinessMarker point={point} onPick={onPick} />}
    </MapContainer>
    {failed && <p className="fl-tile-error" role="status">Peta belum termuat. Periksa koneksi. <button type="button" onClick={() => { setFailed(false); tiles.current?.redraw(); }}>Coba lagi</button></p>}
    <p className="fl-attribution">Peta © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a></p>
  </div>;
}

function MapInteraction({ point, onPick }: { point: Coordinate | null; onPick: (point: Coordinate) => void }) {
  const button = useRef<HTMLButtonElement>(null);
  const map = useMapEvents({ click: (event) => onPick({ lat: event.latlng.lat, lng: wrapLng(event.latlng.lng) }) });
  useEffect(() => { if (button.current) DomEvent.disableClickPropagation(button.current); }, []);
  useEffect(() => { if (point) map.setView(point, Math.max(map.getZoom(), 16), { animate: false }); }, [point?.lat, point?.lng, map]);
  return <button ref={button} className="fl-pick-center" type="button" onClick={(event) => { event.stopPropagation(); const center = map.getCenter(); onPick({ lat: center.lat, lng: wrapLng(center.lng) }); }}>Pilih tengah peta</button>;
}
function wrapLng(lng: number) { return ((lng + 180) % 360 + 360) % 360 - 180; }
function BusinessMarker({ point, onPick }: { point: Coordinate; onPick: (point: Coordinate) => void }) {
  const marker = useRef<LeafletMarker>(null);
  const map = useMap();
  return <Marker ref={marker} position={point} icon={pin} draggable title="Lokasi usaha, geser untuk memindahkan" alt="Pin lokasi usaha" eventHandlers={{ dragend: () => { const selected = marker.current?.getLatLng(); if (selected) onPick({ lat: selected.lat, lng: wrapLng(selected.lng) }); }, keydown: (event) => { if (event.originalEvent.key === 'Enter') map.panTo(point); } }} />;
}
