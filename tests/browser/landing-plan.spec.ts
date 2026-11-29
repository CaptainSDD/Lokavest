import { expect, test } from '@playwright/test';

test('the mobile menu exposes its links in keyboard order and returns focus on Escape', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const menu = page.getByRole('button', { name: 'Menu' });
  const sections = page.getByRole('navigation', { name: 'Bagian halaman' });
  await expect(sections).toBeHidden();
  expect((await menu.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await menu.focus();
  await page.keyboard.press('Enter');
  await expect(sections).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(sections.getByRole('link', { name: 'Cara kerja' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await expect(sections).toBeHidden();
});

test('visitors try the example, then sign in only when ready to analyze their own location', async ({ page }) => {
  const analyses: Array<{ token: string | undefined; body: unknown }> = [];
  const cors = {
    'access-control-allow-origin': '*',
    'access-control-allow-headers': 'authorization, content-type',
    'access-control-allow-methods': 'GET, POST, PUT',
  };
  await page.route(/^https:\/\//, (route) => route.abort());
  await page.route(/\/src\/lib\/auth\.ts(?:\?|$)/, (route) => route.fulfill({
    contentType: 'application/javascript',
    body: `
      const user = { uid: 'landing-test', email: 'user@example.test', isAnonymous: false, getIdToken: async () => 'test-token' };
      const listeners = new Set();
      const state = () => sessionStorage.getItem('test-signed-in')
        ? { status: 'signed-in', user } : { status: 'signed-out' };
      export function subscribeToAuthState(listener) {
        listeners.add(listener);
        queueMicrotask(() => listener(state()));
        return () => listeners.delete(listener);
      }
      export async function signIn() {
        sessionStorage.setItem('test-signed-in', 'true');
        for (const listener of listeners) listener(state());
        return { user };
      }
      export const currentIdToken = async () => 'test-token';
      export const refreshIdToken = currentIdToken;
      export const isAuthCancelled = () => false;
      export const resetPassword = async () => {};
      export const signUp = signIn;
      export const signInWithGoogle = signIn;
      export const signInAsGuest = async () => {};
      export const signOutUser = async () => {};
      export const sendVerificationEmail = async () => {};
    `,
  }));
  await page.route('http://localhost:3000/api/v1/**', (route) => {
    const request = route.request();
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    switch (new URL(request.url()).pathname) {
      case '/api/v1/auth/profile': return route.fulfill({ headers: cors, json: { profile: {} } });
      case '/api/v1/plans': return route.fulfill({ headers: cors, json: { plans: [], deletedIds: [], serverTime: Date.now() } });
      case '/api/v1/analysis':
        analyses.push({ token: request.headers().authorization, body: request.postDataJSON() });
        return route.fulfill({ status: 422, headers: cors, json: {} });
      default: return route.fulfill({ headers: cors, json: { applied: true, plan: request.postDataJSON() } });
    }
  });

  await page.goto('/');
  const signIn = page.locator('header').getByRole('link', { name: 'Masuk', exact: true });
  await expect(signIn).toHaveAttribute('href', '/login');
  await page.locator('#beranda').getByRole('link', { name: 'Coba contoh' }).click();
  await expect(page).toHaveURL(/#coba$/);
  await expect(page.getByRole('heading', { name: 'Contoh laundry kiloan' })).toBeVisible();

  await page.locator('#coba').getByRole('link', { name: 'Mulai rencana usaha' }).click();
  await expect(page).toHaveURL(/\/mulai\/rencana$/);
  await page.getByLabel('Nama usaha').fill('Kopi Pandanaran');
  await page.getByLabel('Jenis usaha').selectOption('beverages');
  await page.getByRole('button', { name: 'Lanjut pilih lokasi' }).click();
  await page.getByText('Masukkan koordinat secara manual').click();
  await page.getByLabel('Lintang', { exact: true }).fill('-6.9797');
  await page.getByLabel('Bujur', { exact: true }).fill('110.4116');
  await page.getByRole('button', { name: 'Gunakan koordinat' }).click();
  await page.getByLabel('Alamat atau patokan usaha').fill('Jl. Pandanaran, Semarang');
  expect(analyses).toEqual([]);

  await page.getByRole('button', { name: 'Analisis lokasi' }).click();
  await expect(page).toHaveURL(/\/login\?rencana=/);
  await expect(page.getByRole('heading', { name: 'Masuk untuk analisis lokasi.' })).toBeVisible();
  expect(analyses).toEqual([]);

  await page.getByRole('link', { name: 'Daftar', exact: true }).click();
  await expect(page).toHaveURL(/\/signup\?rencana=/);
  await page.getByRole('link', { name: 'Masuk', exact: true }).click();
  await page.reload();
  await page.getByLabel('Email').fill('user@example.test');
  await page.getByLabel('Kata sandi', { exact: true }).fill('test-password');
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();

  await expect(page).toHaveURL(/\/beranda\/rencana\/[^/]+\/lokasi$/);
  await expect(page.getByLabel('Alamat atau patokan usaha')).toHaveValue('Jl. Pandanaran, Semarang');
  await expect(page.getByLabel('Lokasi rencana')).toContainText('Minuman');
  await expect(page.getByText(/Klik Analisis lokasi/)).toBeVisible();
  expect(analyses).toEqual([]);

  await page.getByRole('button', { name: 'Analisis lokasi' }).click();
  await expect.poll(() => analyses).toEqual([
    { token: 'Bearer test-token', body: { lat: -6.9797, lng: 110.4116, businessType: 'beverages', googleMap: false } },
  ]);
});
