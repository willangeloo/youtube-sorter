import { defineConfig } from '@playwright/test';

// Uses an installed Chrome: CHROME_PATH if set, else the system one.
const chrome = process.env['CHROME_PATH'];

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  reporter: 'list',
  timeout: 20_000,
  use: {
    baseURL: 'http://localhost:1421',
    locale: 'en-GB',
    timezoneId: 'UTC',
    ...(chrome ? { launchOptions: { executablePath: chrome } } : { channel: 'chrome' }),
  },
  webServer: {
    command: 'npm run build:demo && npx vite preview --mode demo --outDir dist-demo',
    url: 'http://localhost:1421',
    reuseExistingServer: !process.env['CI'],
  },
});
