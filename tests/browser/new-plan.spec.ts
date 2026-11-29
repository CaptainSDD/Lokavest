import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const newPlan = '/beranda/baru';
const localPlansKey = 'framing.plans.v1:preview';

test.beforeEach(async ({ page }) => {
  await page.route(/^https:\/\//, (route) => route.abort());
});

test('Enter validates the current step and continues to location once the identity is complete', async ({ page }) => {
  await page.goto(newPlan);
  const name = page.getByRole('textbox', { name: 'Nama usaha' });
  const category = page.getByRole('combobox', { name: 'Jenis usaha' });
  await expect(name).toHaveAccessibleDescription('Boleh pakai nama sementara.');
  await expect(category.getByRole('option')).toHaveCount(8);
  await expect(page.getByText('Tersimpan di perangkat ini', { exact: true })).toHaveCount(0);

  await name.press('Enter');
  await expect(page).toHaveURL(/\/beranda\/baru$/);
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  await expect(name).toBeFocused();
  await expect(page.getByText('Isi nama usaha terlebih dahulu.')).toBeVisible();

  await name.fill('Kopi Pagi');
  await name.press('Enter');
  await expect(category).toBeFocused();
  await expect(page.getByText('Pilih salah satu jenis usaha.')).toBeVisible();

  await category.selectOption('beverages');
  await name.press('Enter');
  await expect(page).toHaveURL(/\/beranda\/rencana\/[^/]+\/lokasi$/);
  await expect(page.getByText('Tersimpan di perangkat ini', { exact: true })).toBeVisible();
});

test('Nanti saja leaves an empty form without a draft and keeps a partial draft', async ({ page }) => {
  await page.goto(newPlan);
  await expect(page.getByText('Isianmu akan disimpan sebagai draf.')).toHaveCount(0);
  await page.getByRole('button', { name: 'Nanti saja' }).click();
  await expect(page.getByRole('heading', { name: 'Belum ada rencana usaha' })).toBeVisible();
  expect(await page.evaluate((key) => localStorage.getItem(key), localPlansKey)).toBeNull();

  await page.goto(newPlan);
  await page.getByRole('textbox', { name: 'Nama usaha' }).fill('Kopi Draf');
  const skip = page.getByRole('button', { name: 'Nanti saja' });
  await expect(skip).toHaveAccessibleDescription('Isianmu akan disimpan sebagai draf.');
  await skip.click();
  await expect(page).toHaveURL(/\/beranda$/);
  await expect(page.getByText('Isianmu tersimpan sebagai draf. Lanjutkan kapan saja.')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Kopi Draf', { exact: true }).first()).toBeVisible();
});

test('a failed draft write keeps the user and their input on the form', async ({ page }) => {
  await page.addInitScript((key) => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (item, value) {
      if (item === key) throw new DOMException('Test storage failure', 'QuotaExceededError');
      setItem.call(this, item, value);
    };
  }, localPlansKey);

  await page.goto(newPlan);
  const name = page.getByRole('textbox', { name: 'Nama usaha' });
  const category = page.getByRole('combobox', { name: 'Jenis usaha' });
  await name.fill('Kopi Draf');
  await page.getByRole('button', { name: 'Nanti saja' }).click();
  await expect(page.getByRole('alert')).toHaveText('Rencana belum tersimpan. Periksa izin penyimpanan browser.');
  await expect(page).toHaveURL(/\/beranda\/baru$/);

  await category.selectOption('beverages');
  await page.getByRole('button', { name: 'Lanjut pilih lokasi' }).click();
  await expect(page).toHaveURL(/\/beranda\/baru$/);
  await expect(name).toHaveValue('Kopi Draf');
  await expect(category).toHaveValue('beverages');
});

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }, { width: 360, height: 640 }]) {
  test(`the first action is fully visible at ${viewport.width}×${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto(newPlan);
    await expect(page.getByRole('textbox', { name: 'Nama usaha' })).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('combobox', { name: 'Jenis usaha' })).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('button', { name: 'Lanjut pilih lokasi' })).toBeInViewport({ ratio: 1 });
    if (viewport.width === 390) {
      const { violations } = await new AxeBuilder({ page }).include('#home-main').analyze();
      expect(violations.map(({ id }) => id)).toEqual([]);
    }
  });
}
