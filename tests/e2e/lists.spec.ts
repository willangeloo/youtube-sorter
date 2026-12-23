import { expect, test } from '@playwright/test';
import { t } from '../../src/strings';
import { checkbox, expectVideos, goTo, openApp, sample, TITLE, watched, watchLater } from './helpers';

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
