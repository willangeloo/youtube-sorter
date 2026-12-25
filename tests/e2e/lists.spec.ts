import { expect, test } from '@playwright/test';
import { t } from '../../src/strings';
import { button, checkbox, expectVideos, goTo, openApp, sample, TITLE, videos, watched, watchLater } from './helpers';

test('Y-Y5-01 one click adds to Watch later and one click removes', async ({ page }) => {
  await openApp(page, sample());
  const toggle = watchLater(page, TITLE.rain);
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await goTo(page, t.nav.watchLater);
  await expect(page.getByText(t.feed.noWatchLater)).toBeVisible();
});

test('Y-Y5-03 Watch later is ordered by when the video was added', async ({ page }) => {
  await openApp(page, sample());
  // The newest publication is added first, so publication order would give the opposite result.
  await watchLater(page, TITLE.match).click();
  await page.clock.setFixedTime(new Date('2026-12-23T12:05:00Z'));
  await watchLater(page, TITLE.notes).click();
  await goTo(page, t.nav.watchLater);
  await expectVideos(page, [TITLE.notes, TITLE.match]);
});

test('Y-Y6-01 the watched checkbox is saved and can be cleared', async ({ page }) => {
  await openApp(page, sample());
  await watched(page, TITLE.rain).click();
  await expectVideos(page, [TITLE.match, TITLE.notes]);
  await page.reload();
  await expectVideos(page, [TITLE.match, TITLE.notes]);
  await checkbox(page, t.feed.hideWatched).uncheck();
  await expect(watched(page, TITLE.rain)).toBeChecked();
  await watched(page, TITLE.rain).uncheck();
  await checkbox(page, t.feed.hideWatched).check();
  await expectVideos(page, [TITLE.match, TITLE.rain, TITLE.notes]);
});

test('Y-Y6-02 Hide watched is on by default and turned off per view', async ({ page }) => {
  const seed = sample();
  seed.data.watched = ['study1_fixt'];
  await openApp(page, seed);
  const hide = checkbox(page, t.feed.hideWatched);
  await expect(hide).toBeChecked();
  await goTo(page, 'Study');
  await hide.uncheck();
  await expectVideos(page, [TITLE.rain, TITLE.notes]);
  await goTo(page, t.nav.all);
  await expect(hide).toBeChecked();
  await expectVideos(page, [TITLE.match, TITLE.notes]);
  await page.reload();
  await goTo(page, 'Study');
  await expect(hide).not.toBeChecked();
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
  for (const title of [TITLE.rain, TITLE.notes, TITLE.match]) await button(page, `${t.feed.watchLater}: ${title}`).click();
  await watched(page, TITLE.match).dblclick();
  await expect(videos(page)).toHaveCount(2);
  await goTo(page, t.nav.watchLater);
  await expect(videos(page)).toHaveCount(2);
  await button(page, `${t.feed.watchLater}: ${TITLE.notes}`).dblclick();
  await expect(videos(page)).toHaveCount(1);
});
