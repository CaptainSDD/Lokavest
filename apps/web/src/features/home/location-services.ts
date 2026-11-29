import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { isInsideSemarangBoundary } from '../../lib/semarang-boundary';
import { isCoordinate, type Coordinate } from './plans';

/** Kota Semarang bounding box (minLon,minLat,maxLon,maxLat) and centre, from the OSM boundary in lib/semarang-boundary. */
const SEMARANG_BBOX = '110.26,-7.12,110.51,-6.92';
const SEMARANG_CENTRE = { lat: -6.9932, lng: 110.4203 };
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
  });
}

const searchCache = new Map<string, SearchPlace[]>();
export async function searchPlaces(query: string, signal: AbortSignal): Promise<SearchPlace[]> {
  const normalized = query.trim();
  const cached = searchCache.get(normalized.toLocaleLowerCase());
  if (cached) return cached;
  const base = (import.meta.env.VITE_GEOCODER_BASE_URL || 'https://photon.komoot.io').replace(/\/+$/, '');
  const url = new URL(`${base}/api/`);
  url.searchParams.set('q', normalized);
  url.searchParams.set('limit', '8');
  url.searchParams.set('bbox', SEMARANG_BBOX);
  url.searchParams.set('lat', String(SEMARANG_CENTRE.lat));
  url.searchParams.set('lon', String(SEMARANG_CENTRE.lng));
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal.addEventListener('abort', abort, { once: true });
  if (signal.aborted) controller.abort();
  const timeout = window.setTimeout(abort, 12_000);
  try {
    const response = await fetch(url, { signal: controller.signal, credentials: 'omit' });
    if (!response.ok) throw new Error('SEARCH_UNAVAILABLE');
    // The bbox is a rectangle; the polygon check drops results in the corners outside the city.
    const places = parsePlaces(await response.json()).filter((place) => isInsideSemarangBoundary(place.point)).slice(0, 5);
    if (searchCache.size >= 30) searchCache.delete(searchCache.keys().next().value!);
    searchCache.set(normalized.toLocaleLowerCase(), places);
    return places;
  } finally { window.clearTimeout(timeout); signal.removeEventListener('abort', abort); }
}

function positionCode(error: unknown): string {
  return typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '';
}

export const MAX_PIN_ACCURACY_METERS = 100;

function readPosition({ latitude, longitude, accuracy }: Pick<GeolocationCoordinates, 'latitude' | 'longitude' | 'accuracy'>): CurrentPosition {
  const point = { lat: latitude, lng: longitude };
  if (!isCoordinate(point) || !Number.isFinite(accuracy) || accuracy < 0) throw new Error('INVALID_POSITION');
  return { point, accuracy };
}

function canRetryPosition(error: unknown): boolean {
  return ['2', '3'].includes(positionCode(error));
}

async function getBrowserPosition(): Promise<CurrentPosition> {
  if (globalThis.isSecureContext === false) throw new Error('GEOLOCATION_REQUIRES_SECURE_CONTEXT');
  const policyDocument = document as Document & {
    permissionsPolicy?: { allowsFeature(name: string): boolean };
    featurePolicy?: { allowsFeature(name: string): boolean };
  };
  const policy = policyDocument.permissionsPolicy ?? policyDocument.featurePolicy;
  if (policy?.allowsFeature('geolocation') === false) throw new Error('GEOLOCATION_DISABLED_BY_POLICY');

  const geolocation = navigator.geolocation;
  if (!geolocation) throw new Error('GEOLOCATION_UNSUPPORTED');
  const request = (enableHighAccuracy: boolean, timeout: number) =>
    new Promise<GeolocationPosition>((resolve, reject) =>
      geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy, timeout, maximumAge: 0 }))
      .then(({ coords }) => readPosition(coords));

  let approximate: CurrentPosition | undefined;
  try {
    approximate = await request(false, 8_000);
    if (approximate.accuracy <= MAX_PIN_ACCURACY_METERS) return approximate;
  } catch (error) {
    if (!canRetryPosition(error)) throw error;
  }

  try {
    const precise = await request(true, 12_000);
    return approximate && approximate.accuracy < precise.accuracy ? approximate : precise;
  } catch (error) {
    if (approximate && canRetryPosition(error)) return approximate;
    throw error;
  }
}

export async function getCurrentPosition(): Promise<CurrentPosition> {
  if (!Capacitor.isNativePlatform()) return getBrowserPosition();
  const result = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 });
  return readPosition(result.coords);
}

export function positionError(error: unknown): string {
  const reason = error instanceof Error ? error.message : '';
  if (reason === 'GEOLOCATION_REQUIRES_SECURE_CONTEXT') return 'Browser memerlukan HTTPS untuk membaca lokasi. Jika sedang menguji di komputer ini, buka localhost. Kamu juga bisa memilih titik di peta.';
  if (reason === 'GEOLOCATION_DISABLED_BY_POLICY') return 'Halaman ini memblokir akses lokasi. Jika membuka dari pratinjau, buka Lokavest langsung di tab baru atau pilih titik di peta.';
  if (reason === 'GEOLOCATION_UNSUPPORTED') return 'Akses lokasi tidak tersedia di browser ini. Cari alamat atau pilih titik di peta.';
  const code = positionCode(error);
  if (['1', 'OS-PLUG-GLOC-0003'].includes(code)) return 'Izin lokasi ditolak. Izinkan Lokasi di pengaturan situs atau aplikasi, lalu coba lagi.';
  if (['3', 'OS-PLUG-GLOC-0010'].includes(code)) return 'Lokasi belum ditemukan tepat waktu. Coba lagi atau pilih titik di peta.';
  return 'Posisi belum bisa ditemukan. Pastikan layanan lokasi perangkat aktif, atau pilih titik di peta.';
}
