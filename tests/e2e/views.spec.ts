import { expect, test, type Page } from '@playwright/test';
import { timeAgo } from '../../src/core/timeAgo';
import { t } from '../../src/strings';
import {
  button, channelItem, checkbox, expectVideos, feedRequests, goTo, goToVideos, nav, NOW, openApp, openMenu, sample,
  SPORT, STUDY, tab, TITLE, toggleWatchLater, UPDATED, videoItem, videos, warningList, warnings,
} from './helpers';

/** sample() with favourite categories: Study (Study channel) and Games (Sport channel). */
function favourites() {
  const seed = sample();
  seed.data.categories = [
    { id: 'c-study', name: 'Study', color: 'teal', favourite: true },
    { id: 'c-games', name: 'Games', color: 'blue', favourite: true },
  ];
  const sport = seed.data.channels[1];
  if (sport) sport.categoryIds = ['c-games'];
  return seed;
}

const favouriteGroup = (page: Page) => page.getByRole('group', { name: t.feed.favourites });
const updated = (iso: string) => t.feed.lastUpdated(timeAgo(iso, new Date(NOW), t.locale));

test('V-R-01 V-R-04 Refresh asks only for the selected favourite, and only it looks fresh', async ({ page }) => {
  await openApp(page, favourites());
  await button(favouriteGroup(page), 'Study').click();
  const requested = feedRequests(page);
  await button(page, t.feed.refresh).click();
  await expect(page.getByText(updated(NOW))).toBeVisible();
  expect(requested).toEqual([STUDY]);
  await button(favouriteGroup(page), 'Study').click();
  await expect(page.getByText(updated(UPDATED))).toBeVisible();
});

test('V-R-01 Refresh on a category page asks only for its channels', async ({ page }) => {
  await openApp(page, favourites());
  await goTo(page, 'Games');
  const requested = feedRequests(page);
  await button(page, t.feed.refresh).click();
  await expect(page.getByText(updated(NOW))).toBeVisible();
  expect(requested).toEqual([SPORT]);
});

test('V-R-02 Refresh all in Settings asks for every channel', async ({ page }) => {
  await openApp(page, sample());
  await goTo(page, t.nav.settings);
  const requested = feedRequests(page);
  await button(page, t.settings.refreshAll).click();
  await expect.poll(() => [...requested].sort()).toEqual([SPORT, STUDY].sort());
});

test('V-C-01 a channel line shows its categories as coloured tags', async ({ page }) => {
  await openApp(page, favourites());
  await goTo(page, t.nav.all);
  await expect(channelItem(page, TITLE.study).locator('[data-color="teal"]')).toHaveText('Study');
  await expect(channelItem(page, TITLE.sport).locator('[data-color="blue"]')).toHaveText('Games');
  await expect(channelItem(page, TITLE.sport).locator('[data-color="teal"]')).toHaveCount(0);
});

test('V-C-02 the drop-down is alphabetical, filters ignoring case and accents, and ticks several', async ({ page }) => {
  const seed = sample();
  seed.data.categories = ['Zen', 'Éclair', 'apple'].map((name, i) => ({ id: `c-${i}`, name, color: 'teal', favourite: false }));
  await openApp(page, seed);
  await goTo(page, t.nav.all);
  await button(page, `${t.channels.categories}: ${TITLE.sport}`).click();
  const choices = page.getByRole('dialog', { name: `${t.channels.categories}: ${TITLE.sport}` });
  const boxes = choices.getByRole('checkbox');
  await expect(boxes).toHaveCount(3);
  for (const [i, name] of ['apple', 'Éclair', 'Zen'].entries()) await expect(boxes.nth(i)).toHaveAccessibleName(name);
  const filter = choices.getByRole('searchbox', { name: t.categories.filter });
  await filter.fill('ECL');
  await expect(boxes).toHaveCount(1);
  await boxes.check();
  await filter.fill('qqq');
  await expect(boxes).toHaveCount(0);
  await expect(choices.getByText(t.categories.noMatches)).toBeVisible();
  await filter.fill('');
  await checkbox(choices, 'Zen').check();
  await expect(checkbox(choices, 'Éclair')).toBeChecked();
  await button(choices, t.menu.close).click();
  await expect(channelItem(page, TITLE.sport).locator('[data-color]')).toHaveText(['Éclair', 'Zen']);
});

test('V-C-03 marking and unmarking a favourite adds and removes its Home button', async ({ page }) => {
  await openApp(page, sample());
  await expect(button(favouriteGroup(page), 'Study')).toHaveCount(0);
  const toggle = async (pressed: string) => {
    await goTo(page, t.nav.manageCategories);
    await button(page, `${t.categories.favourite}: Study`).click();
    await expect(button(page, `${t.categories.favourite}: Study`)).toHaveAttribute('aria-pressed', pressed);
    await goTo(page, t.nav.home);
  };
  await toggle('true');
  await expect(button(favouriteGroup(page), 'Study')).toBeVisible();
  await toggle('false');
  await expect(button(favouriteGroup(page), 'Study')).toHaveCount(0);
});

test('V-C-04 the colour chosen in Settings is used on tags, the Home button and the left bar', async ({ page }) => {
  await openApp(page, favourites());
  await goTo(page, t.nav.settings);
  const group = page.getByRole('group', { name: t.settings.categoryColors });
  await group.getByRole('combobox', { name: 'Study', exact: true }).selectOption({ label: t.settings.colors.purple });
  // The element carrying data-color in the left bar must hold the category name.
  const line = nav(page).locator('[data-color="purple"]');
  await expect(line.filter({ hasText: 'Study' }).first()).toBeVisible();
  await goTo(page, t.nav.all);
  await expect(channelItem(page, TITLE.study).locator('[data-color="purple"]')).toHaveText('Study');
  await goTo(page, t.nav.home);
  await expect(button(favouriteGroup(page), 'Study')).toHaveAttribute('data-color', 'purple');
  await expect(button(favouriteGroup(page), 'Games')).toHaveAttribute('data-color', 'blue');
});

test('V-L-01 the left bar lists everything in order', async ({ page }) => {
  const seed = sample();
  seed.data.playlists = [{ id: 'p-trips', name: 'Trips', videos: [] }];
  await openApp(page, seed);
  await expect(nav(page).locator('h2, button')).toHaveText([
    t.nav.home,
    t.nav.categories, 'Study', t.nav.manageCategories,
    t.nav.playlists, t.nav.watchLater, 'Trips', t.nav.managePlaylists,
    t.nav.channels, t.nav.all, t.nav.uncategorised,
    t.nav.settings,
  ]);
});

test('V-L-02 All and Uncategorised switch between the channel list and their videos', async ({ page }) => {
  await openApp(page, sample());
  for (const [view, titles, count] of [
    [t.nav.all, [TITLE.match, TITLE.rain, TITLE.notes], 2],
    [t.nav.uncategorised, [TITLE.match], 1],
  ] as const) {
    await goTo(page, view);
    await expect(tab(page, t.tabs.channels)).toHaveAttribute('aria-pressed', 'true');
    const list = page.getByRole('list', { name: t.channels.list, exact: true });
    await expect(list.getByRole('listitem')).toHaveCount(count);
    await tab(page, t.tabs.videos).click();
    await expect(tab(page, t.tabs.videos)).toHaveAttribute('aria-pressed', 'true');
    await expect(list).toHaveCount(0);
    await expectVideos(page, [...titles]);
    await tab(page, t.tabs.channels).click();
    await expect(list).toBeVisible();
    await expect(videos(page)).toHaveCount(0);
  }
});

test('V-H-01 the app opens on Home with search, favourites, Hide watched, Refresh and the feed', async ({ page }) => {
  await openApp(page, favourites());
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(t.nav.home);
  await expect(page.getByRole('searchbox', { name: t.feed.searchHome })).toBeVisible();
  await expect(favouriteGroup(page).getByRole('button')).toHaveCount(2);
  await expect(checkbox(page, t.feed.hideWatched)).not.toBeChecked();
  await expect(button(page, t.feed.refresh)).toBeVisible();
  await expectVideos(page, [TITLE.match, TITLE.rain, TITLE.notes]);
});

test('V-H-02 favourite buttons combine, each video once, newest first', async ({ page }) => {
  const seed = favourites();
  seed.data.channels[0]?.categoryIds.push('c-games');
  await openApp(page, seed);
  const study = button(favouriteGroup(page), 'Study');
  const games = button(favouriteGroup(page), 'Games');
  await study.click();
  await expect(study).toHaveAttribute('aria-pressed', 'true');
  await expectVideos(page, [TITLE.rain, TITLE.notes]);
  await games.click();
  await expect(study).toHaveAttribute('aria-pressed', 'true');
  await expectVideos(page, [TITLE.match, TITLE.rain, TITLE.notes]);
  await study.click();
  await games.click();
  await expect(games).toHaveAttribute('aria-pressed', 'false');
  await expectVideos(page, [TITLE.match, TITLE.rain, TITLE.notes]);
});

test('V-H-03 Home search finds channels and videos within the selected categories', async ({ page }) => {
  await openApp(page, favourites());
  const search = page.getByRole('searchbox', { name: t.feed.searchHome });
  const found = page.getByRole('list', { name: t.feed.foundChannels }).getByRole('button');
  await expect(found).toHaveCount(0);
  await search.fill('harbour');
  await expect(found).toHaveText([TITLE.sport]);
  await expectVideos(page, [TITLE.match]);
  await button(favouriteGroup(page), 'Study').click();
  await expect(found).toHaveCount(0);
  await expect(videos(page)).toHaveCount(0);
  await expect(page.getByText(t.feed.noMatches)).toBeVisible();
});

test('V-W-01 V-W-02 warnings name the channel and reason, show it, and go after a good refresh', async ({ page }) => {
  const feed = `**/__yt/feeds/videos.xml?channel_id=${STUDY}`;
  await page.route(feed, (route) => route.fulfill({ status: 404, body: '' }));
  await openApp(page, sample());
  await expect(warnings(page, 1)).toHaveCount(0);
  await button(page, t.feed.refresh).click();
  await expect(warnings(page, 1)).toHaveAttribute('aria-expanded', 'false');
  await goTo(page, t.nav.settings);
  await warnings(page, 1).click();
  const line = warningList(page, 1).getByRole('listitem');
  await expect(line).toContainText(t.warnings.channel(TITLE.study));
  await expect(line).toContainText(t.channels.failed.notFound);
  await button(line, `${t.warnings.showChannel}: ${TITLE.study}`).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(t.headings.all);
  await expect(tab(page, t.tabs.channels)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('searchbox', { name: t.channels.search })).toHaveValue(TITLE.study);
  await expect(page.getByRole('list', { name: t.channels.list, exact: true }).getByRole('listitem')).toHaveCount(1);

  await page.unroute(feed);
  await goTo(page, t.nav.home);
  await button(page, t.feed.refresh).click();
  await expect(warnings(page, 1)).toHaveCount(0);
});

test('V-V-01 views and likes are shown, and left out when YouTube gives none', async ({ page }) => {
  const seed = sample();
  const rain = seed.cache.feeds[STUDY]?.videos[0];
  const notes = seed.cache.feeds[STUDY]?.videos[1];
  if (!rain || !notes) throw new Error('no study videos');
  Object.assign(rain, { views: 1234, likes: 1 });
  notes.views = 0;
  await openApp(page, seed);
  const full = videoItem(page, TITLE.rain);
  for (const text of [TITLE.study, '3 days ago', t.feed.views(1234, '1.2K'), t.feed.likes(1, '1')]) {
    await expect(full).toContainText(text);
  }
  await expect(checkbox(full, `${t.feed.watched}: ${TITLE.rain}`)).toBeVisible();
  await expect(button(full, `${t.feed.more}: ${TITLE.rain}`)).toBeVisible();
  // A real 0 views is shown; a missing number is not shown at all.
  await expect(videoItem(page, TITLE.notes)).toContainText(t.feed.views(0, '0'));
  await expect(videoItem(page, TITLE.notes)).not.toContainText(/\blikes?\b/);
  await expect(videoItem(page, TITLE.match)).not.toContainText(/\b(views?|likes?)\b/);
});

test('V-V-02 cards or compact list, remembered', async ({ page }) => {
  await openApp(page, sample());
  const group = page.getByRole('group', { name: t.feed.layout });
  const height = async () => (await videos(page).first().boundingBox())?.height ?? 0;
  await expect(button(group, t.feed.cards)).toHaveAttribute('aria-pressed', 'true');
  const card = await height();
  await button(group, t.feed.rows).click();
  await expect.poll(height).toBeLessThan(card);
  await page.reload();
  await expect(button(group, t.feed.rows)).toHaveAttribute('aria-pressed', 'true');
  await goTo(page, 'Study');
  await expect(button(group, t.feed.rows)).toHaveAttribute('aria-pressed', 'true');
});

test('V-V-03 the menu saves to Watch later and playlists, makes a playlist and sets categories', async ({ page }) => {
  const seed = sample();
  seed.data.playlists = [{ id: 'p-trips', name: 'Trips', videos: [] }];
  await openApp(page, seed);
  const menu = await openMenu(page, TITLE.match);
  await checkbox(menu, t.nav.watchLater).check();
  await checkbox(menu, 'Trips').check();
  const name = menu.getByRole('textbox', { name: t.playlists.name });
  await name.fill('watch LATER');
  await button(menu, t.playlists.create).click();
  await expect(menu.getByText(t.playlists.duplicate)).toBeVisible();
  await name.fill('Sport');
  await button(menu, t.playlists.create).dblclick();
  await expect(checkbox(menu, 'Sport')).toBeChecked();
  await expect(button(nav(page), 'Sport')).toHaveCount(1);
  const categories = menu.getByRole('group', { name: t.menu.categories(TITLE.sport) });
  await expect(categories.getByRole('searchbox', { name: t.categories.filter })).toBeVisible();
  await checkbox(categories, 'Study').check();
  await button(menu, t.menu.close).click();
  await expect(menu).toBeHidden();
  await expect(button(page, `${t.feed.more}: ${TITLE.match}`)).toBeFocused();
  for (const view of [t.nav.watchLater, 'Trips', 'Sport', 'Study']) {
    await goTo(page, view);
    await expect(button(videos(page), TITLE.match)).toBeVisible();
  }
});

test('V-P-01 create, rename and delete playlists, with refused names', async ({ page }) => {
  await openApp(page);
  await goTo(page, t.nav.managePlaylists);
  const create = async (name: string) => {
    await page.getByRole('textbox', { name: t.playlists.name }).fill(name);
    await button(page, t.playlists.create).click();
  };
  await create('Trips');
  await expect(button(nav(page), 'Trips')).toBeVisible();
  for (const taken of ['tRIPS', 'watch later']) {
    await create(taken);
    await expect(page.getByText(t.playlists.duplicate)).toBeVisible();
  }
  await create('   ');
  await expect(page.getByText(t.categories.problems.length)).toBeVisible();

  await button(page, `${t.categories.rename}: Trips`).click();
  await page.getByRole('textbox', { name: t.categories.newName('Trips') }).fill('Journeys');
  await button(page, t.categories.save).click();
  await expect(button(nav(page), 'Journeys')).toBeVisible();
  await expect(button(nav(page), 'Trips')).toHaveCount(0);

  const remove = button(page, `${t.categories.remove}: Journeys`);
  const dialog = page.getByRole('dialog', { name: t.playlists.confirmDelete('Journeys') });
  await remove.click();
  await button(dialog, t.cancel).click();
  await expect(button(nav(page), 'Journeys')).toBeVisible();
  await remove.click();
  await button(dialog, t.playlists.confirmDeleteButton).click();
  await expect(button(nav(page), 'Journeys')).toHaveCount(0);
});

test('V-P-03 a playlist has its own view, last added first', async ({ page }) => {
  const seed = sample();
  seed.data.playlists = [{ id: 'p-trips', name: 'Trips', videos: [] }];
  await openApp(page, seed);
  await goTo(page, 'Trips');
  await expect(videos(page)).toHaveCount(0);
  await goTo(page, t.nav.home);
  // Newest publication first, so publication order would give the opposite result.
  for (const [title, at] of [[TITLE.match, NOW], [TITLE.notes, '2026-12-23T12:05:00Z']] as const) {
    await page.clock.setFixedTime(new Date(at));
    const menu = await openMenu(page, title);
    await checkbox(menu, 'Trips').check();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
  }
  await goTo(page, 'Trips');
  await expectVideos(page, [TITLE.notes, TITLE.match]);
});

test('V-S-01 theme: Same as system by default, Light or Dark at once and remembered', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await openApp(page);
  const root = page.locator('html');
  await expect(root).toHaveAttribute('data-theme', 'light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await goTo(page, t.nav.settings);
  const theme = page.getByRole('combobox', { name: t.settings.theme, exact: true });
  await expect(theme).toHaveValue('system');
  await theme.selectOption({ label: t.settings.themes.light });
  await expect(root).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(root).toHaveAttribute('data-theme', 'light');
  await goTo(page, t.nav.settings);
  await theme.selectOption({ label: t.settings.themes.dark });
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await theme.selectOption({ label: t.settings.themes.system });
  await expect(root).toHaveAttribute('data-theme', 'light');
});

test('V-D-02 playlists, favourites, colours, theme and layout survive a restart', async ({ page }) => {
  await openApp(page, sample());
  await button(page, t.feed.rows).click();
  await toggleWatchLater(page, TITLE.rain);
  const menu = await openMenu(page, TITLE.match);
  await menu.getByRole('textbox', { name: t.playlists.name }).fill('Trips');
  await button(menu, t.playlists.create).click();
  await expect(checkbox(menu, 'Trips')).toBeChecked();
  await page.keyboard.press('Escape');
  await goTo(page, t.nav.manageCategories);
  await button(page, `${t.categories.favourite}: Study`).click();
  await goTo(page, t.nav.settings);
  await page.getByRole('combobox', { name: 'Study', exact: true }).selectOption({ label: t.settings.colors.pink });
  await page.getByRole('combobox', { name: t.settings.theme, exact: true }).selectOption({ label: t.settings.themes.dark });

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(button(page, t.feed.rows)).toHaveAttribute('aria-pressed', 'true');
  await expect(button(favouriteGroup(page), 'Study')).toHaveAttribute('data-color', 'pink');
  await goTo(page, 'Trips');
  await expectVideos(page, [TITLE.match]);
  await goTo(page, t.nav.watchLater);
  await expectVideos(page, [TITLE.rain]);
  await goToVideos(page);
  await expect(videos(page)).toHaveCount(3);
});

/** sample() where the Study channel failed its last refresh. */
function failing() {
  const seed = sample();
  const feed = seed.cache.feeds[STUDY];
  if (feed) feed.failed = 'notFound';
  return seed;
}

test('V-W-01 a failed save opens the warnings, even after they were closed', async ({ page }) => {
  await openApp(page, failing());
  await warnings(page, 1).click();
  await warnings(page, 1).click();
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new Error('full');
    };
  });
  await checkbox(page, `${t.feed.watched}: ${TITLE.rain}`).check();
  await expect(warningList(page, 2)).toContainText(t.notices.saveFailed);
});

test('V-W-02 Show channel works again after the search was changed', async ({ page }) => {
  await openApp(page, failing());
  const search = page.getByRole('searchbox', { name: t.channels.search });
  const show = button(page, `${t.warnings.showChannel}: ${TITLE.study}`);
  await warnings(page, 1).click();
  await show.click();
  await search.fill('');
  await show.click();
  await expect(search).toHaveValue(TITLE.study);
});

test('V-W-01 the warning of a channel that never loaded does not promise old videos', async ({ page }) => {
  const seed = failing();
  seed.cache.feeds[STUDY] = { videos: [], failed: 'network', updated: null };
  await openApp(page, seed);
  await warnings(page, 1).click();
  await expect(warningList(page, 1)).toContainText(t.warnings.channel(TITLE.study, false));
});

test('V-V-03 letting go of the mouse outside after selecting text keeps the menu open', async ({ page }) => {
  await openApp(page, sample());
  const menu = await openMenu(page, TITLE.rain);
  const name = menu.getByRole('textbox', { name: t.playlists.name });
  await name.fill('Calm');
  const box = await name.boundingBox();
  if (!box) throw new Error('no text box');
  await page.mouse.move(box.x + 30, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(5, 5, { steps: 4 });
  await page.mouse.up();
  await expect(name).toHaveValue('Calm');
  await page.mouse.click(5, 5);
  await expect(menu).toBeHidden();
});
