import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:5173';

export default defineConfig({
  testDir: './tests/browser',
  timeout: 60_000,
  use: {
    baseURL,
    browserName: 'chromium',
    channel: process.env.LOKAVEST_BROWSER_CHANNEL || undefined,
    locale: 'id-ID',
    viewport: { width: 1280, height: 900 },
  },
  webServer: {
    command: 'npm run dev -w @framing/web -- --host 127.0.0.1 --mode browser-test',
    url: baseURL + '/beranda',
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
