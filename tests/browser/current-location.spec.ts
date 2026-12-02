import { expect, test } from '@playwright/test';
import { chooseBeverages } from './location-search';

test('uses the current location in Semarang and preserves the business pin outside the city', async ({ page, context }) => {
  await page.route(/^https:\/\//, (route) => route.abort());
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: -6.9797, longitude: 110.4116, accuracy: 25 });
  await page.goto('/beranda/baru');
  await page.getByLabel('Nama usaha').fill('Lokasi Uji');
  await chooseBeverages(page);
  await page.getByRole('button', { name: 'Lanjut pilih lokasi' }).click();

  const locate = page.getByRole('button', { name: 'Gunakan lokasi saat ini' });
  await locate.click();
  await expect(page.getByText(/Akurasi sekitar 25 meter/)).toBeVisible();
  // The raw coordinate sits behind a disclosure in the editing card.
  await page.getByText('Koordinat titik').click();
  await expect(page.getByText('-6.979700, 110.411600', { exact: true })).toBeVisible();

  await page.getByLabel('Alamat atau patokan usaha').fill('Jl. Pandanaran, Semarang');
  await page.getByRole('button', { name: 'Konfirmasi lokasi' }).click();
  await expect(page.getByRole('heading', { name: 'Lokasi tersimpan' })).toBeVisible();

  // With a pin chosen, search folds away behind one button.
  const searchAgain = page.getByRole('button', { name: 'Cari alamat lain' });
  await context.setGeolocation({ latitude: -6.979085, longitude: 110.413696, accuracy: 500 });
  await searchAgain.click();
  await locate.click();
  await expect(page.getByText(/Akurasi sekitar 500 meter/)).toBeVisible();
  await expect(page.locator('.fl-address')).toHaveText('Jl. Pandanaran, Semarang');

  await context.setGeolocation({ latitude: -7.98, longitude: 112.63, accuracy: 25 });
  // A new document starts with a fresh geolocation cache.
  await page.reload();
  await searchAgain.click();
  await locate.click();
  await expect(page.getByText(/Posisimu di luar Kota Semarang/)).toBeVisible();
  await expect(page.locator('.fl-address')).toHaveText('Jl. Pandanaran, Semarang');
});
