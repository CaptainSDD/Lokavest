import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ native: false, position: vi.fn() }));
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => mocks.native } }));
vi.mock('@capacitor/geolocation', () => ({ Geolocation: { getCurrentPosition: mocks.position } }));
import { getCurrentPosition, parsePlaces, positionError } from './location-services';
import { isCoordinate, readPlans } from './plans';

beforeEach(() => {
  mocks.native = false;
  mocks.position.mockReset();
  vi.stubGlobal('document', {});
});
afterEach(() => vi.unstubAllGlobals());

it('parses longitude and latitude in the correct order', () => {
  expect(parsePlaces({ features: [{ geometry: { coordinates: [112.63, -7.98] }, properties: { name: 'Jalan Ijen', city: 'Malang' } }] }))
    .toEqual([{ point: { lat: -7.98, lng: 112.63 }, label: 'Jalan Ijen, Malang' }]);
});
it('rejects malformed and out-of-range provider coordinates', () => {
  expect(parsePlaces({ features: [null, {}, { geometry: { coordinates: [300, -7] }, properties: { name: 'Wrong' } }] })).toEqual([]);
  expect(() => parsePlaces({ error: 'unavailable' })).toThrow('INVALID_SEARCH_RESPONSE');
  expect(isCoordinate({ lat: 0, lng: 0 })).toBe(true);
  expect(isCoordinate({ lat: Infinity, lng: 0 })).toBe(false);
});
it('preserves the draft while discarding corrupted coordinate fields', () => {
  vi.stubGlobal('localStorage', { getItem: () => JSON.stringify([{ id: 'old', name: 'Old', category: 'Retail', location: '', status: 'draft', step: 2, coordinates: { lat: 300, lng: 0 }, locationConfirmed: true }]) });
  const plans = readPlans('test');
  expect(plans).toHaveLength(1);
  expect(plans[0]?.coordinates).toBeUndefined();
  expect(plans[0]?.locationConfirmed).toBe(false);
});
it('uses browser geolocation when called', async () => {
  const get = vi.fn((resolve) => resolve({ coords: { latitude: -7.98, longitude: 112.63, accuracy: 24 } }));
  vi.stubGlobal('navigator', { geolocation: { getCurrentPosition: get } });
  expect(await getCurrentPosition()).toEqual({ point: { lat: -7.98, lng: 112.63 }, accuracy: 24 });
  expect(get).toHaveBeenCalledOnce();
  expect(mocks.position).not.toHaveBeenCalled();
});
it('tries a fresh high-accuracy position when the first lookup times out', async () => {
  const get = vi.fn()
    .mockImplementationOnce((_resolve, reject) => reject({ code: 3 }))
    .mockImplementationOnce((resolve) => resolve({ coords: { latitude: -6.9797, longitude: 110.4116, accuracy: 50 } }));
  vi.stubGlobal('navigator', { geolocation: { getCurrentPosition: get } });
  await expect(getCurrentPosition()).resolves.toEqual({ point: { lat: -6.9797, lng: 110.4116 }, accuracy: 50 });
  expect(get).toHaveBeenNthCalledWith(1, expect.any(Function), expect.any(Function), { enableHighAccuracy: false, timeout: 8000, maximumAge: 0 });
  expect(get).toHaveBeenNthCalledWith(2, expect.any(Function), expect.any(Function), { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 });
});

it('replaces a coarse reading with a more accurate fresh reading', async () => {
  const get = vi.fn()
    .mockImplementationOnce((resolve) => resolve({ coords: { latitude: -6.979085, longitude: 110.413696, accuracy: 500 } }))
    .mockImplementationOnce((resolve) => resolve({ coords: { latitude: -6.9544, longitude: 110.3783, accuracy: 20 } }));
  vi.stubGlobal('navigator', { geolocation: { getCurrentPosition: get } });
  await expect(getCurrentPosition()).resolves.toEqual({ point: { lat: -6.9544, lng: 110.3783 }, accuracy: 20 });
  expect(get).toHaveBeenCalledTimes(2);
});

it('keeps a coarse reading marked as approximate if the fresh lookup times out', async () => {
  const get = vi.fn()
    .mockImplementationOnce((resolve) => resolve({ coords: { latitude: -6.979085, longitude: 110.413696, accuracy: 500 } }))
    .mockImplementationOnce((_resolve, reject) => reject({ code: 3 }));
  vi.stubGlobal('navigator', { geolocation: { getCurrentPosition: get } });
  await expect(getCurrentPosition()).resolves.toMatchObject({ accuracy: 500 });
});

it('does not retry a denied permission', async () => {
  const denied = { code: 1 };
  const get = vi.fn((_resolve, reject) => reject(denied));
  vi.stubGlobal('navigator', { geolocation: { getCurrentPosition: get } });
  await expect(getCurrentPosition()).rejects.toBe(denied);
  expect(get).toHaveBeenCalledOnce();
});

it('explains why an HTTP origin or an embedded preview cannot read the device location', async () => {
  const get = vi.fn();
  vi.stubGlobal('navigator', { geolocation: { getCurrentPosition: get } });
  vi.stubGlobal('isSecureContext', false);
  await expect(getCurrentPosition().catch(positionError)).resolves.toContain('HTTPS');

  vi.stubGlobal('isSecureContext', true);
  vi.stubGlobal('document', { featurePolicy: { allowsFeature: () => false } });
  await expect(getCurrentPosition().catch(positionError)).resolves.toContain('pratinjau');
  expect(get).not.toHaveBeenCalled();
});

it('uses the native plugin and preserves permission errors', async () => {
  mocks.native = true;
  mocks.position.mockResolvedValue({ coords: { latitude: -7.98, longitude: 112.63, accuracy: 24 } });
  expect((await getCurrentPosition()).accuracy).toBe(24);
  expect(mocks.position).toHaveBeenCalledWith(expect.objectContaining({ timeout: 15000, enableHighAccuracy: true }));
  mocks.position.mockRejectedValue({ code: 'OS-PLUG-GLOC-0003' });
  await expect(getCurrentPosition()).rejects.toMatchObject({ code: 'OS-PLUG-GLOC-0003' });
  expect(positionError({ code: 1 })).toContain('Izin lokasi ditolak');
  expect(positionError({ code: 3 })).toContain('tepat waktu');
});
