import { expect, test } from '@playwright/test';

test('uses the current location in Semarang and preserves the business pin outside the city', async ({ page, context }) => {
  await page.route(/^https:\/\//, (route) => route.abort());
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: -6.9797, longitude: 110.4116, accuracy: 25 });
  await page.goto('/beranda/baru');
  await page.getByLabel('Nama usaha').fill('Lokasi Uji');
  await page.getByLabel('Jenis usaha').selectOption('beverages');
  await page.getByRole('button', { name: 'Lanjut pilih lokasi' }).click();

  const locate = page.getByRole('button', { name: 'Gunakan lokasi saat ini' });
  await locate.click();
  await expect(page.getByText(/Posisimu ditemukan\. Akurasi sekitar 25 meter/)).toBeVisible();
  // The raw coordinate sits behind a disclosure in the editing card.
  await page.getByText('Koordinat titik').click();
  await expect(page.getByText('-6.979700, 110.411600', { exact: true })).toBeVisible();
  // Once saved, the map context card carries the stored pin.
  const pin = page.locator('.fh-map-coordinates');

  await page.getByLabel('Alamat atau patokan usaha').fill('Jl. Pandanaran, Semarang');
  await page.getByRole('button', { name: 'Konfirmasi lokasi' }).click();
  await expect(page.getByRole('heading', { name: 'Lokasi tersimpan' })).toBeVisible();
  await expect(pin).toHaveText('-6.97970, 110.41160');

  await context.setGeolocation({ latitude: -6.979085, longitude: 110.413696, accuracy: 500 });
  await locate.click();
  await expect(page.getByText(/Posisi perangkat masih perkiraan kasar.*500 meter/)).toBeVisible();
  await expect(pin).toHaveText('-6.97970, 110.41160');
  await expect(page.locator('.fl-address')).toHaveText('Jl. Pandanaran, Semarang');

  await context.setGeolocation({ latitude: -7.98, longitude: 112.63, accuracy: 25 });
  // A new document starts with a fresh geolocation cache.
  await page.reload();
  await locate.click();
  await expect(page.getByText(/Posisimu ditemukan di luar Kota Semarang/)).toBeVisible();
  await expect(pin).toHaveText('-6.97970, 110.41160');
});
