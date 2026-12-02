import { useEffect, useState } from 'react';
import { divIcon } from 'leaflet';
import { MapContainer, Marker, Polyline, TileLayer, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import type { Coordinate } from './plans';

const pins = {
    A: mapPin('A', 'is-a'),
    B: mapPin('B', 'is-b'),
    AB: mapPin('A/B', 'is-shared'),
};

function mapPin(label: string, variant: string) {
    return divIcon({ className: `bc-map-pin ${variant}`, html: label, iconSize: [32, 32], iconAnchor: [16, 16] });
}

function FitLocations({ a, b }: { a: Coordinate; b: Coordinate }) {
    const map = useMap();
    useEffect(() => {
        const fit = () => {
            map.invalidateSize({ pan: false, debounceMoveend: true });
            const maxZoom = a.lat === b.lat && a.lng === b.lng ? 16 : 19;
            map.fitBounds([[a.lat, a.lng], [b.lat, b.lng]], { padding: [36, 36], maxZoom, animate: false });
        };
        fit();
        const observer = new ResizeObserver(fit);
        observer.observe(map.getContainer());
        return () => observer.disconnect();
    }, [a, b, map]);
    return null;
}

export default function ComparisonMap({ a, b }: { a?: Coordinate; b?: Coordinate }) {
    const [hasTiles, setHasTiles] = useState(false);
    const [tileError, setTileError] = useState(false);
    const center = a ?? b;
    if (!center) return null;
    const shared = a && b && a.lat === b.lat && a.lng === b.lng;

    return <figure className="bc-map">
        <div role="img" aria-label={a && b ? 'Peta lokasi A dan B' : `Peta lokasi ${a ? 'A' : 'B'}`}>
            <div aria-hidden="true">
                <MapContainer className="bc-map-canvas" center={center} zoom={15}
                    dragging={false} keyboard={false} scrollWheelZoom={false} doubleClickZoom={false}
                    touchZoom={false} boxZoom={false} zoomControl={false} attributionControl={false}>
                    <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={19}
                        eventHandlers={{ tileload: () => setHasTiles(true), tileerror: () => setTileError(true) }} />
                    <FitLocations a={a ?? center} b={b ?? center} />
                    {a && b && !shared && <Polyline positions={[a, b]} interactive={false}
                        pathOptions={{ color: '#1B3769', dashArray: '6 6', weight: 2 }} />}
                    {shared
                        ? <Marker position={center} icon={pins.AB} interactive={false} keyboard={false} />
                        : <>
                            {a && <Marker position={a} icon={pins.A} interactive={false} keyboard={false} />}
                            {b && <Marker position={b} icon={pins.B} interactive={false} keyboard={false} />}
                        </>}
                </MapContainer>
            </div>
        </div>
        <figcaption>
            {tileError && !hasTiles && <span role="status">Peta dasar belum termuat.</span>}
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>
        </figcaption>
    </figure>;
}
