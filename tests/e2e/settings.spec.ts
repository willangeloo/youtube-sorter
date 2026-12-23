import { expect, test, type Page } from '@playwright/test';
import { t } from '../../src/strings';
import {
  around, button, expectVideos, goTo, nav, openApp, sample, STUDY, TITLE, videos, watched, watchLater,
} from './helpers';

const file = (text: string) => ({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(text) });
const backup = (extra: object = {}) =>
  file(JSON.stringify({ app: 'youtube-sorter', exportedAt: '2026-12-01T00:00:00Z', ...sample().data, ...extra }));
const dialog = (page: Page) => page.getByRole('dialog', { name: t.settings.confirmImport });

test('Y-Y8-02 a valid backup restores everything after confirmation', async ({ page }) => {
  await openApp(page);
  await goTo(page, t.nav.settings);
  const input = page.getByLabel(t.settings.importBackup);
  await input.setInputFiles(backup());
  await button(dialog(page), t.cancel).click();
  await expect(button(nav(page), 'Study')).toHaveCount(0);

  await input.setInputFiles(backup());
  await button(dialog(page), t.settings.confirmImportButton).click();
  await expect(page.getByRole('status')).toContainText(t.settings.imported);
  await expect(button(nav(page), 'Study')).toBeVisible();
  await goTo(page, t.nav.channels);
  await expect(page.getByRole('list', { name: t.channels.list, exact: true }).getByRole('listitem')).toHaveCount(2);
});

test('Y-Y8-02 invalid and wrong-version files are refused and nothing changes', async ({ page }) => {
  await openApp(page, sample());
  await goTo(page, t.nav.settings);
  const input = page.getByLabel(t.settings.importBackup);
  await input.setInputFiles(file('not a backup'));
  await expect(page.getByText(t.settings.importErrors.invalid)).toBeVisible();
  await input.setInputFiles(backup({ formatVersion: 99, channels: [] }));
  await expect(page.getByText(t.settings.importErrors.version)).toBeVisible();
  await expect(dialog(page)).toBeHidden();
  await goTo(page, t.nav.all);
  await expectVideos(page, [TITLE.match, TITLE.rain, TITLE.notes]);
});

test('Y-S-01 changes and cached feeds survive a reload', async ({ page }) => {
  await openApp(page);
  await goTo(page, t.nav.channels);
  await page.getByRole('textbox', { name: t.channels.url }).fill(`https://www.youtube.com/channel/${STUDY}`);
  await button(page, t.channels.add).click();
  await expect(page.getByRole('status')).toContainText(t.channels.added(TITLE.study));
  await goTo(page, t.nav.all);
  await watchLater(page, TITLE.rain).click();
  await watched(page, TITLE.notes).click();
  await expect(button(page, TITLE.notes)).toHaveCount(0);

  await page.route('**/__yt/**', (route) => route.abort());
  await page.reload();
  await expect(button(page, TITLE.rain)).toBeVisible();
  await expect(watchLater(page, TITLE.rain)).toHaveAttribute('aria-pressed', 'true');
  await expect(button(page, TITLE.notes)).toHaveCount(0);
});

test('Y-S-02 an unreadable data file is kept and the user is told', async ({ page }) => {
  await openApp(page, { data: '{"formatVersion":1,' });
  const notice = page.getByRole('alert').filter({ hasText: around(t.notices.badData) });
  await expect(notice).toBeVisible();
  await expect(videos(page)).toHaveCount(0);
  await expect(page.getByText(t.feed.noChannels)).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('youtube-sorter:data.bad'))).toBe('{"formatVersion":1,');
  await button(notice, t.notices.dismiss).click();
  await expect(notice).toBeHidden();
});

test('N5 a normal session requests only localhost and i.ytimg.com', async ({ page, context }) => {
  const hosts = new Set<string>();
  context.on('request', (request) => {
    const url = new URL(request.url());
    if (!['data:', 'blob:'].includes(url.protocol)) hosts.add(url.hostname);
  });
  await openApp(page, sample());
  await button(page, t.feed.refresh).click();
  await expect(page.getByRole('progressbar')).toBeHidden();
  await button(page, TITLE.rain).click();
  await goTo(page, t.nav.channels);
  await page.getByRole('textbox', { name: t.channels.url }).fill('https://www.youtube.com/@train');
  await button(page, t.channels.add).click();
  await expect(page.getByRole('status')).toContainText(t.channels.added('Night Trains'));
  await goTo(page, t.nav.all);
  await expect(button(page, 'Across the mountains by sleeper train')).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect([...hosts].sort()).toEqual(['i.ytimg.com', 'localhost']);
});
