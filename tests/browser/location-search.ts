import { type Page } from '@playwright/test';

/** Picks Jalan Pandanaran (-6.9797, 110.4116) through address search, with the geocoder answered locally. */
export async function choosePandanaranFromSearch(page: Page) {
  await page.route('https://photon.komoot.io/**', (route) => route.fulfill({
    headers: { 'access-control-allow-origin': '*' },
    json: { features: [{ geometry: { coordinates: [110.4116, -6.9797] }, properties: { name: 'Jalan Pandanaran', city: 'Semarang' } }] },
  }));
  await page.getByLabel('Cari alamat atau nama tempat').fill('Jalan Pandanaran');
  await page.getByRole('button', { name: 'Cari', exact: true }).click();
  await page.getByRole('button', { name: /Jalan Pandanaran, Semarang/ }).click();
}
