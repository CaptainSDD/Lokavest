import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { isCoordinate, type Coordinate } from './plans';
export type PlaceResult = { point: Coordinate; label: string };
export type SearchPlace = PlaceResult;
export type CurrentPosition = { point: Coordinate; accuracy: number };

export function parsePlaces(data: unknown): SearchPlace[] {
  if (typeof data !== 'object' || data === null || !('features' in data) || !Array.isArray(data.features)) throw new Error('INVALID_SEARCH_RESPONSE');
  return data.features.flatMap((feature: unknown): SearchPlace[] => {
    if (typeof feature !== 'object' || feature === null || !('geometry' in feature) || !('properties' in feature)) return [];
    const geometry = feature.geometry as { coordinates?: unknown } | null;
    const properties = feature.properties as Record<string, unknown> | null;
    if (!geometry || !Array.isArray(geometry.coordinates) || !properties) return [];
    const point = { lng: geometry.coordinates[0], lat: geometry.coordinates[1] };
    if (!isCoordinate(point)) return [];
    const street = [properties.street, properties.housenumber].filter((v) => typeof v === 'string' || typeof v === 'number').join(' ');
    const parts = [properties.name, street, properties.district, properties.city, properties.state, properties.country]
      .filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
    const address = [...new Set(parts)].join(', ');
    return address ? [{ point, label: address }] : [];
  }).slice(0, 5);
}

const searchCache = new Map<string, SearchPlace[]>();
export async function searchPlaces(query: string, signal: AbortSignal): Promise<SearchPlace[]> {
  const normalized = query.trim();
  const cached = searchCache.get(normalized.toLocaleLowerCase());
  if (cached) return cached;
  const base = (import.meta.env.VITE_GEOCODER_BASE_URL || 'https://photon.komoot.io').replace(/\/+$/, '');
  const url = new URL(`${base}/api/`);
  url.searchParams.set('q', normalized);
  url.searchParams.set('limit', '5');
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal.addEventListener('abort', abort, { once: true });
  if (signal.aborted) controller.abort();
  const timeout = window.setTimeout(abort, 12_000);
  try {
    const response = await fetch(url, { signal: controller.signal, credentials: 'omit' });
    if (!response.ok) throw new Error('SEARCH_UNAVAILABLE');
    const places = parsePlaces(await response.json());
    if (searchCache.size >= 30) searchCache.delete(searchCache.keys().next().value!);
    searchCache.set(normalized.toLocaleLowerCase(), places);
    return places;
  } finally { window.clearTimeout(timeout); signal.removeEventListener('abort', abort); }
}

export async function getCurrentPosition(): Promise<CurrentPosition> {
  const options = { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 };
  const result = Capacitor.isNativePlatform()
    ? await Geolocation.getCurrentPosition(options)
    : await new Promise<GeolocationPosition>((resolve, reject) => {
      if (!navigator.geolocation) { reject(new Error('GEOLOCATION_UNSUPPORTED')); return; }
      navigator.geolocation.getCurrentPosition(resolve, reject, options);
    });
  const point = { lat: result.coords.latitude, lng: result.coords.longitude };
  if (!isCoordinate(point)) throw new Error('INVALID_POSITION');
  return { point, accuracy: Math.max(0, Number.isFinite(result.coords.accuracy) ? result.coords.accuracy : 0) };
}

export function positionError(error: unknown): string {
  const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '';
  if (['1', 'OS-PLUG-GLOC-0003'].includes(code)) return 'Izin lokasi ditolak. Kamu tetap bisa mencari alamat atau memilih titik di peta.';
  if (['3', 'OS-PLUG-GLOC-0010'].includes(code)) return 'Lokasi belum ditemukan tepat waktu. Coba lagi atau pilih titik di peta.';
  return 'Posisi belum bisa ditemukan. Pastikan layanan lokasi aktif, atau pilih lokasi usaha secara manual.';
}
