import { expect, test } from '@playwright/test';
import { t } from '../../src/strings';
import {
  button, checkbox, expectVideos, goTo, goToVideos, openApp, openMenu, sample, TITLE, toggleWatchLater,
  videos, watched,
} from './helpers';

test('Y-Y5-01 two clicks add to Watch later and two remove', async ({ page }) => {
  await openApp(page, sample());
  const isSaved = async (saved: boolean) => {
    const menu = await openMenu(page, TITLE.rain);
    await expect(checkbox(menu, t.nav.watchLater)).toBeChecked({ checked: saved });
    await page.keyboard.press('Escape');
  };
  await isSaved(false);
  await toggleWatchLater(page, TITLE.rain);
  await isSaved(true);
  await toggleWatchLater(page, TITLE.rain);
  await isSaved(false);
  await goTo(page, t.nav.watchLater);
  await expect(page.getByText(t.feed.noneSaved)).toBeVisible();
});

test('Y-Y5-03 Watch later is ordered by when the video was added', async ({ page }) => {
  await openApp(page, sample());
  // The newest publication is added first, so publication order would give the opposite result.
  await toggleWatchLater(page, TITLE.match);
  await page.clock.setFixedTime(new Date('2026-12-23T12:05:00Z'));
  await toggleWatchLater(page, TITLE.notes);
  await goTo(page, t.nav.watchLater);
  await expectVideos(page, [TITLE.notes, TITLE.match]);
});

test('Y-Y6-01 the watched checkbox is saved and can be cleared', async ({ page }) => {
  await openApp(page, sample());
  const hide = checkbox(page, t.feed.hideWatched);
  await hide.check();
  await watched(page, TITLE.rain).click();
  await expectVideos(page, [TITLE.match, TITLE.notes]);
  await page.reload();
  await expectVideos(page, [TITLE.match, TITLE.notes]);
  await hide.uncheck();
  await expect(watched(page, TITLE.rain)).toBeChecked();
  await watched(page, TITLE.rain).uncheck();
  await hide.check();
  await expectVideos(page, [TITLE.match, TITLE.rain, TITLE.notes]);
});

test('V-H-04 Y-Y6-02 Hide watched is off by default and remembered per view', async ({ page }) => {
  const seed = sample();
  seed.data.watched = ['study1_fixt'];
  await openApp(page, seed);
  const hide = checkbox(page, t.feed.hideWatched);
  await expect(hide).not.toBeChecked();
  await expectVideos(page, [TITLE.match, TITLE.rain, TITLE.notes]);
  await goTo(page, 'Study');
  await expect(hide).not.toBeChecked();
  await hide.check();
  await expectVideos(page, [TITLE.notes]);
  await goToVideos(page);
  await expect(hide).not.toBeChecked();
  await page.reload();
  await expect(hide).not.toBeChecked();
  await goTo(page, 'Study');
  await expect(hide).toBeChecked();
});

test('Y-Y4-01 a click opens the video once, and so does a double click', async ({ page }) => {
  await openApp(page, sample());
  const opened = () => page.evaluate(() => window.__opened);
  await button(page, TITLE.rain).click();
  await expect.poll(opened).toEqual(['https://www.youtube.com/watch?v=study1_fixt']);
  await button(page, TITLE.match).dblclick();
  await expect.poll(opened).toEqual(['https://www.youtube.com/watch?v=study1_fixt', 'https://www.youtube.com/watch?v=sport1_fixt']);
});

test('Y-Y5-01 Y-Y6-01 a double click never touches the video that moves into place', async ({ page }) => {
  await openApp(page, sample());
  for (const title of [TITLE.rain, TITLE.notes, TITLE.match]) await toggleWatchLater(page, title);
  await checkbox(page, t.feed.hideWatched).check();
  await watched(page, TITLE.match).dblclick();
  await expect(videos(page)).toHaveCount(2);
  await goTo(page, t.nav.watchLater);
  await expect(videos(page)).toHaveCount(3);
  const menu = await openMenu(page, TITLE.notes);
  await checkbox(menu, t.nav.watchLater).dblclick();
  await expect(button(page, TITLE.rain)).toBeVisible();
  await expect(button(page, TITLE.match)).toBeVisible();
  const stored = await page.evaluate(() => localStorage.getItem('youtube-sorter:data') ?? '');
  const ids = (JSON.parse(stored) as { watchLater: { id: string }[] }).watchLater.map((v) => v.id);
  expect(ids).toEqual(expect.arrayContaining(['study1_fixt', 'sport1_fixt']));
  expect(await page.evaluate(() => window.__opened)).toEqual([]);
});
