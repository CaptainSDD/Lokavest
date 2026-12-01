import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { choosePandanaranFromSearch } from './location-search';
import { type Plan } from '../../apps/web/src/features/home/plans';
import { reviewSnapshot } from '../../apps/web/src/features/home/review';

test('runs the local wizard, opens a PDF, and shows the same saved metrics in the dashboard', async ({ page }, info) => {
  await page.route(/^https:\/\//, (route) => route.abort());
  await page.addInitScript(() => {
    const open = window.open.bind(window);
    window.open = (url, target, features) => {
      const popup = open(url, target, features);
      if (popup) popup.print = () => {};
      return popup;
    };
  });
  await page.goto('/mulai');
  await expect(page).toHaveURL(/\/beranda\/baru$/);
  await page.getByLabel('Nama usaha').fill('Kopi Pandanaran');
  await page.getByRole('combobox', { name: 'Jenis usaha' }).click();
  await page.getByRole('option', { name: /kedai kopi/i }).click();
  await page.getByRole('button', { name: 'Lanjut pilih lokasi' }).click();

  await choosePandanaranFromSearch(page);
  await page.getByLabel('Alamat atau patokan usaha').fill('Jl. Pandanaran, Semarang');
  await page.screenshot({ path: info.outputPath('location-desktop.png') });
  await page.getByRole('button', { name: 'Konfirmasi lokasi' }).click();
  await page.getByRole('link', { name: 'Lanjut ke penjualan' }).click();

  await page.getByRole('button', { name: 'Isi angka sementara' }).click();
  await page.locator('#sales-low').fill('45');
  await page.locator('#sales-high').fill('70');
  await page.getByRole('button', { name: 'Simpan & lanjut ke biaya' }).click();

  // Both steps have this button, and the old page stays until the cost step has loaded.
  await expect(page.locator('#cost-equipment')).toBeVisible();
  await page.getByRole('button', { name: 'Isi angka sementara' }).click();
  const equipment = page.locator('#cost-equipment');
  await expect(equipment).toHaveValue('18000000');
  await equipment.fill('19000000');
  await expect(page.getByText('Sudah kamu ubah', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /Kembalikan angka awal Peralatan/ }).click();
  await expect(equipment).toHaveValue('18000000');
  await page.getByRole('button', { name: 'Simpan & lanjut ke modal' }).click();

  await page.locator('#funding-own').fill('45000000');
  await page.getByRole('button', { name: 'Simpan & periksa rencana' }).click();
  await page.locator('#review-ack').check();
  // Saving the review opens the simulation in the same action.
  await page.getByRole('button', { name: 'Simpan & jalankan simulasi' }).click();
  await expect(page.getByRole('tab', { name: 'Ringkasan' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('heading', { name: 'Kapan modalmu kembali?' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Risiko uang habis' })).toBeInViewport();
  const summaryA11y = await new AxeBuilder({ page }).include('#home-main').analyze();
  expect(summaryA11y.violations.map(({ id, nodes }) => ({ id, nodes: nodes.map((node) => node.failureSummary) }))).toEqual([]);
  await page.screenshot({ path: info.outputPath('simulation-desktop.png') });
  await page.getByRole('button', { name: 'Coba kalau keadaan memburuk' }).click();
  await expect(page.getByRole('tab', { name: 'Kalau keadaan memburuk' })).toHaveAttribute('aria-selected', 'true');
  // One problem is shown at a time; each of the three can be picked.
  const stressRegion = page.getByRole('region', { name: 'Kalau keadaan memburuk' });
  for (const chip of ['Pembeli berkurang', 'Biaya naik', 'Lambat ramai']) {
    await stressRegion.getByRole('button', { name: chip }).click();
    await expect(stressRegion.getByRole('button', { name: chip })).toHaveAttribute('aria-pressed', 'true');
    await expect(stressRegion.getByText('Pembeli minimal supaya tidak rugi', { exact: true })).toHaveCount(1);
  }
  await page.getByRole('tab', { name: 'Uang tiap bulan' }).click();
  await expect(page.getByRole('heading', { name: 'Uang tunaimu dari bulan ke bulan' })).toBeVisible();
  await expect(page).toHaveURL(/tab=arus-kas/);
  const wizardA11y = await new AxeBuilder({ page }).include('#home-main').analyze();
  expect(wizardA11y.violations.map(({ id, nodes }) => ({ id, nodes: nodes.map((node) => node.failureSummary) }))).toEqual([]);

  const opened = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Unduh laporan PDF' }).click();
  const popup = await opened;
  await expect(popup.getByRole('heading', { name: 'Kopi Pandanaran' })).toBeVisible();
  await expect(popup.getByText(/Tanpa data lokasi/).first()).toBeVisible();
  await expect(popup.getByText('Pembeli minimal supaya tidak rugi', { exact: true })).toHaveCount(4);
  const pdf = await popup.pdf({ path: info.outputPath('keuangan.pdf'), preferCSSPageSize: true });
  expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  expect(pdf.length).toBeLessThanOrEqual(2_000_000);
  await popup.close();

  await page.getByRole('button', { name: 'Simpan hasil' }).click();
  await expect(page.getByText('Perubahan berhasil disimpan', { exact: true })).toBeVisible();
  await page.goto('/mulai');
  await expect(page).toHaveURL(/\/beranda$/);
  await expect(page.getByRole('heading', { name: 'Ringkasan rencana' })).toBeVisible();
  await expect(page.getByRole('row', { name: /Kopi Pandanaran/ })).toContainText('Tersimulasi');
  await page.screenshot({ path: info.outputPath('dashboard-desktop.png'), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('dashboard-mobile.png'), fullPage: true });
  const dashboardA11y = await new AxeBuilder({ page }).include('#home-main').analyze();
  expect(dashboardA11y.violations.map(({ id, nodes }) => ({ id, nodes: nodes.map((node) => node.failureSummary) }))).toEqual([]);
});


test('compares two locations under the same funding and reports unavailable local assumptions', async ({ page }) => {
  const first: Plan = {
    id: 'a', name: 'Kopi Pandanaran', category: 'Minuman / kedai kopi', businessType: 'beverages',
    location: 'Pandanaran', coordinates: { lat: -6.9797, lng: 110.4116 }, locationConfirmed: true, step: 6, status: 'simulated',
    sales: { price: 22000, customersLow: 45, customersHigh: 70, days: 28, source: 'manual' },
    funding: { ownCapital: 45000000, usesLoan: false },
    costs: { equipment: 18000000, renovation: 12000000, deposit: 5000000, hpp: 8800, rent: 2500000, wages: 5000000, utilities: 1200000, internet: 0, other: 800000, source: 'example' },
  };
  const second: Plan = {
    ...first, id: 'b', name: 'Kopi Tembalang', location: 'Tembalang',
    coordinates: { lat: -7.055, lng: 110.438 }, sales: { ...first.sales!, customersLow: 20, customersHigh: 35 },
  };
  const plans = [first, second].map((plan) => {
    const snapshot = reviewSnapshot(plan);
    return { ...plan, review: { snapshot, reviewedAt: '2026-11-28T08:00:00Z' }, cashSettings: { version: 1, snapshot, months: 24, salesChange: 0, seed: 42 } };
  });
  await page.addInitScript((saved) => localStorage.setItem('framing.plans.v1:preview', JSON.stringify({ plans: saved, pendingDeletes: [] })), plans);
  await page.goto('/beranda/bandingkan?rencana=a');
  await expect(page.getByRole('heading', { name: 'Bandingkan dua lokasi' })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Kopi Pandanaran' })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Kopi Tembalang' })).toBeVisible();
  await expect(page.getByRole('row', { name: /Skor lokasi/ })).toContainText('Tanpa data lokasi');
  await expect(page.getByRole('row', { name: /Balik modal \(biasanya\)/ })).toBeVisible();
});
