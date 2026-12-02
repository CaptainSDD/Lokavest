import { expect, test, type Page } from '@playwright/test';
import { chooseBeverages } from './location-search';
import type { Plan } from '../../apps/web/src/features/home/plans';

test('redirects a signed-out visitor from the workspace to login', async ({ page }) => {
  await page.route(/\/src\/lib\/firebase\.ts(?:\?|$)/, (route) => route.fulfill({
    contentType: 'application/javascript',
    body: 'export const auth = {onAuthStateChanged(callback) {queueMicrotask(() => callback(null)); return () => {};}};',
  }));
  await page.goto('/beranda/rencana');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('button', { name: 'Masuk', exact: true })).toBeVisible();
});

test('syncs a draft between devices and retries a disconnected deletion', async ({ browser, page }) => {
  const remote = new Map<string, Plan>();
  const deletedIds = new Set<string>();
  let blockDeletes = false;
  let rejectedDeletes = 0;
  const cors = {
    'access-control-allow-origin': '*',
    'access-control-allow-headers': 'authorization, content-type',
    'access-control-allow-methods': 'GET, PUT, DELETE',
  };

  async function mockAccount(tab: Page) {
    await tab.route(/\/src\/lib\/firebase\.ts(?:\?|$)/, (route) => route.fulfill({
      contentType: 'application/javascript',
      body: "export const auth = {onAuthStateChanged(callback) {queueMicrotask(() => callback({uid: 'sync-test', email: 'user@example.test', isAnonymous: false, getIdToken: async () => 'test-token'})); return () => {};}};",
    }));
    await tab.route('https://**/*', (route) => route.abort());
    await tab.route('http://localhost:3000/api/v1/plans**', (route) => {
      const request = route.request();
      const method = request.method();
      const id = new URL(request.url()).pathname.split('/').at(-1)!;
      if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      if (request.headers().authorization !== 'Bearer test-token') return route.fulfill({ status: 401, headers: cors });
      if (method === 'GET') return route.fulfill({ headers: cors, json: { plans: [...remote.values()], deletedIds: [...deletedIds], serverTime: Date.now() } });
      if (method === 'PUT') {
        const plan = request.postDataJSON() as Plan;
        remote.set(id, plan);
        return route.fulfill({ headers: cors, json: { applied: true, plan } });
      }
      if (blockDeletes) {
        rejectedDeletes++;
        return route.abort();
      }
      deletedIds.add(id);
      remote.delete(id);
      return route.fulfill({ headers: cors, json: { deleted: true } });
    });
  }

  await mockAccount(page);
  await page.goto('/mulai');
  await expect(page).toHaveURL(/\/beranda\/baru$/);
  await expect(page.getByText('Tersimpan di akunmu', { exact: true })).toHaveCount(0);
  await page.getByLabel('Nama usaha').fill('Kopi Sinkron');
  await chooseBeverages(page);
  await page.getByRole('button', { name: 'Lanjut pilih lokasi' }).click();
  await expect.poll(() => remote.size).toBe(1);
  await expect(page.getByText('Tersimpan di akunmu', { exact: true })).toBeVisible();

  const other = await browser.newContext({ baseURL: 'http://127.0.0.1:5173' });
  try {
    const otherPage = await other.newPage();
    await mockAccount(otherPage);
    await otherPage.goto('/mulai');
    await expect(otherPage).toHaveURL(/\/beranda$/);
    await expect(otherPage.getByRole('row', { name: /Kopi Sinkron/ })).toBeVisible();

    blockDeletes = true;
    await otherPage.getByRole('row', { name: /Kopi Sinkron/ }).getByRole('link', { name: 'Kopi Sinkron' }).click();
    await otherPage.getByRole('button', { name: 'Batalkan rencana', exact: true }).click();
    await otherPage.getByRole('dialog').getByRole('button', { name: 'Ya, batalkan rencana', exact: true }).click();
    await expect(otherPage.getByText('Belum tersinkron, dicoba lagi nanti')).toBeVisible();
    await expect.poll(() => rejectedDeletes).toBeGreaterThan(0);
    expect(remote.size).toBe(1);
    await otherPage.reload();
    await expect(otherPage.getByText('Belum tersinkron, dicoba lagi nanti')).toBeVisible();
    await expect(otherPage.getByRole('row', { name: /Kopi Sinkron/ })).toHaveCount(0);

    blockDeletes = false;
    await otherPage.getByRole('button', { name: 'Coba lagi' }).click();
    await expect.poll(() => remote.size).toBe(0);
    await page.goto('/beranda');
    await expect(page.getByText('Tersimpan di akunmu', { exact: true })).toBeVisible();
    await expect(page.getByRole('row', { name: /Kopi Sinkron/ })).toHaveCount(0);
  } finally {
    await other.close();
  }
});
