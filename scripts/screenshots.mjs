// Makes the README pictures from the demo build. Usage: npm run build:demo && node scripts/screenshots.mjs
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';

const server = spawn('npx', ['vite', 'preview', '--mode', 'demo', '--outDir', 'dist-demo', '--port', '1422'], { detached: true });
await new Promise((resolve) => server.stdout.on('data', (d) => String(d).includes('1422') && resolve()));

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
const HUES = [195, 30, 150, 265, 350, 90];
async function open(options) {
  const page = await browser.newPage({ deviceScaleFactor: 2, baseURL: 'http://localhost:1422', ...options });
  await page.clock.setFixedTime('2026-12-21T09:00:00Z');
  await page.route('https://i.ytimg.com/**', (route) => {
    const id = route.request().url().split('/').at(-2) ?? '';
    const hue = HUES[[...id].reduce((sum, c) => sum + c.charCodeAt(0), 0) % HUES.length];
    const shift = (id.charCodeAt(5) % 7) * 25;
    return route.fulfill({
      contentType: 'image/svg+xml',
      body: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180"><rect width="320" height="180" fill="hsl(${hue} 35% 72%)"/><circle cx="${60 + shift}" cy="70" r="34" fill="hsl(${hue} 60% 88%)"/><path d="M0 180V130L90 80l70 55 60-35 100 60v20z" fill="hsl(${hue} 40% 38%)"/></svg>`,
    });
  });
  await page.goto('/');
  return page;
}
const button = (page, name) => page.getByRole('button', { name, exact: true });

const page = await open({ viewport: { width: 1180, height: 760 } });
await button(page, 'Categories').click();
for (const name of ['Study', 'Chill', 'Sports', 'Games']) {
  await page.getByLabel('New category').fill(name);
  await button(page, 'Create').click();
}
await button(page, 'Channels').click();
await page.locator('input[type=file]').setInputFiles('tests/fixtures/subscriptions.csv');
await page.getByRole('status').filter({ hasText: 'added' }).waitFor();
const assign = async (channel, names) => {
  await button(page, `Categories: ${channel}`).click();
  const group = page.getByRole('group', { name: `Categories: ${channel}` });
  for (const name of names) await group.getByLabel(name, { exact: true }).check();
  if (channel !== 'Slow Kitchen') await button(page, `Categories: ${channel}`).click();
};
await assign('Quiet Study Room', ['Study', 'Chill']);
await assign('Night Trains', ['Chill']);
await assign('Harbour Football', ['Sports']);
await assign('Pixel Garden', ['Games', 'Chill']);
await assign('Slow Kitchen', ['Chill']);
await page.screenshot({ path: 'docs/screenshots/channels.png' });
await button(page, 'Chill').click();
await button(page, 'Watch later: Bread with three ingredients').click();
await page.mouse.move(0, 0);
await page.waitForLoadState('networkidle');
await page.screenshot({ path: 'docs/screenshots/feed.png' });

const state = await page.evaluate(() => ({ ...localStorage }));
const narrow = await open({ viewport: { width: 380, height: 760 }, colorScheme: 'dark' });
await narrow.evaluate((s) => Object.assign(localStorage, s), state);
await narrow.reload();
await narrow.waitForLoadState('networkidle');
await narrow.screenshot({ path: 'docs/screenshots/narrow-dark.png' });

await browser.close();
process.kill(-server.pid);
