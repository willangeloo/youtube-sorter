import { expect, test, type Route } from '@playwright/test';
import { emptyData } from '../../src/core/model';
import { t } from '../../src/strings';
import {
  around, button, channelItem, checkbox, expectVideos, goTo, goToVideos, openApp, sample, STUDY, TITLE, videos, warningList, warnings, WORLD,
} from './helpers';

test('Y-Y3-04 Refresh shows progress until every channel has answered', async ({ page }) => {
  const held: Route[] = [];
  await page.route('**/__yt/feeds/**', (route) => void held.push(route));
  await openApp(page, sample());
  await button(page, t.feed.refresh).click();
  const bar = page.getByRole('progressbar', { name: t.feed.refreshing });
  await expect(bar).toBeVisible();
  await expect(page.getByText(t.feed.progress(0, 2))).toBeVisible();
  await expect.poll(() => held.length).toBe(2);
  await held[0]?.continue();
  await expect(page.getByText(t.feed.progress(1, 2))).toBeVisible();
  await held[1]?.continue();
  await expect(bar).toBeHidden();
});

test('Y-Y3-05 a failed channel is marked and keeps its videos; the others load', async ({ page }) => {
  await page.route(`**/__yt/feeds/videos.xml?channel_id=${STUDY}`, (route) => route.fulfill({ status: 404, body: '' }));
  await openApp(page, sample());
  await button(page, t.feed.refresh).click();
  await expect(warnings(page, 1)).toBeVisible();
  await expect(button(page, TITLE.rain)).toBeVisible();
  await expect(button(page, 'Why the offside rule exists')).toBeVisible();
  await goTo(page, t.nav.all);
  await expect(channelItem(page, TITLE.study)).toContainText(t.channels.failed.notFound);
  await expect(channelItem(page, TITLE.sport)).not.toContainText(t.channels.failed.notFound);
});

test('Y-Y3-06 offline reload shows the last feed and when it was updated', async ({ page }) => {
  await page.route('**/__yt/**', (route) => route.abort('internetdisconnected'));
  await openApp(page, sample());
  await page.reload();
  const titles = [TITLE.match, TITLE.rain, TITLE.notes];
  await expectVideos(page, titles);
  await expect(page.getByText(around(t.feed.lastUpdated))).toBeVisible();
  await button(page, t.feed.refresh).click();
  await warnings(page, 2).click();
  await expect(warningList(page, 2).getByRole('listitem')).toHaveCount(2);
  await expectVideos(page, titles);
});

test('Y-Y3-08 entities, accents, emoji and right-to-left titles display as written', async ({ page }) => {
  const data = emptyData();
  data.channels = [{ id: WORLD, title: 'Café Ñandú ☕', categoryIds: [] }];
  await openApp(page, { data });
  await button(page, t.feed.refresh).click();
  await expect(videos(page)).toHaveCount(6);
  for (const title of ['Tom & Jerry\'s "best" café <3', 'Receita de pão de queijo 🧀 com café', 'مرحبا بالعالم: جولة في السوق', 'שלום עולם']) {
    const open = button(page, title);
    await expect(open).toBeVisible();
    expect(await open.evaluate((el) => !!(el.closest('[dir="auto"]') ?? el.querySelector('[dir="auto"]')))).toBe(true);
  }
});

test('Y-Y7-01 Shorts are hidden by default', async ({ page }) => {
  await openApp(page, sample());
  await expect(videos(page)).toHaveCount(3);
  await expect(button(page, TITLE.desk)).toHaveCount(0);
  await expect(page.getByText(t.feed.hidden(0, 1))).toBeVisible();
});

test('Y-Y7-02 the setting shows Shorts with a badge', async ({ page }) => {
  await openApp(page, sample());
  await goTo(page, t.nav.settings);
  await checkbox(page, t.settings.showShorts).check();
  await goToVideos(page);
  await expect(videos(page)).toHaveCount(4);
  await expect(videos(page).filter({ hasText: TITLE.desk })).toContainText(t.feed.short);
  await expect(videos(page).getByText(t.feed.short, { exact: true })).toHaveCount(1);
});

test('Y-Y9-01 search filters the current view by title or channel name', async ({ page }) => {
  await openApp(page, sample());
  const search = page.getByRole('searchbox', { name: t.feed.searchHome });
  await search.fill('NOTES');
  await expectVideos(page, [TITLE.notes]);
  await search.fill('harbour foot');
  await expectVideos(page, [TITLE.match]);
  await goTo(page, 'Study');
  await page.getByRole('searchbox', { name: t.feed.search }).fill('harbour');
  await expect(page.getByText(t.feed.noMatches)).toBeVisible();
});
