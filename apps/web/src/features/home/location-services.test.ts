import { expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ native: false, position: vi.fn() }));
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => mocks.native } }));
vi.mock('@capacitor/geolocation', () => ({ Geolocation: { getCurrentPosition: mocks.position } }));
import { getCurrentPosition, parsePlaces, positionError } from './location-services';
import { isCoordinate, readPlans } from './plans';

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
  vi.unstubAllGlobals();
});
it('uses browser geolocation when called', async () => {
  const get = vi.fn((resolve) => resolve({ coords: { latitude: -7.98, longitude: 112.63, accuracy: 24 } }));
  vi.stubGlobal('navigator', { geolocation: { getCurrentPosition: get } });
  expect(await getCurrentPosition()).toEqual({ point: { lat: -7.98, lng: 112.63 }, accuracy: 24 });
  expect(get).toHaveBeenCalledOnce();
  expect(mocks.position).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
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
