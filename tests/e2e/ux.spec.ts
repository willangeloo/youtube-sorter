import { expect, test, type Locator, type Page } from '@playwright/test';
import { COLORS } from '../../src/core/model';
import { t } from '../../src/strings';
import {
  button, channelItem, checkbox, goTo, goToVideos, nav, openApp, openMenu, sample, SPORT, STUDY, tab, TITLE, warnings,
  warningList, watched,
} from './helpers';

/** Reaches the control with Tab only, then checks that its focus can be seen. */
async function tabTo(page: Page, target: Locator) {
  await expect(target).toBeVisible();
  for (let i = 0; i < 200; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) break;
    await page.keyboard.press('Tab');
  }
  await expect(target).toBeFocused();
  const outline = await target.evaluate((el) => {
    const style = getComputedStyle(el);
    return style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0;
  });
  expect(outline, 'visible focus outline').toBe(true);
}

async function press(page: Page, target: Locator, key: 'Enter' | 'Space') {
  await tabTo(page, target);
  await page.keyboard.press(key);
}

test('N7 keyboard only: add, categorise, open and mark watched', async ({ page }) => {
  await openApp(page);
  await press(page, button(nav(page), t.nav.all), 'Enter');
  await tabTo(page, page.getByRole('textbox', { name: t.channels.url }));
  await page.keyboard.type(`https://www.youtube.com/channel/${STUDY}`);
  await press(page, button(page, t.channels.add), 'Enter');
  await expect(page.getByRole('status')).toContainText(t.channels.added(TITLE.study));

  await press(page, button(nav(page), t.nav.manageCategories), 'Enter');
  await tabTo(page, page.getByRole('textbox', { name: t.categories.name }));
  await page.keyboard.type('Study');
  await press(page, button(page, t.categories.create), 'Space');
  const favourite = button(page, `${t.categories.favourite}: Study`);
  await press(page, favourite, 'Space');
  await expect(favourite).toHaveAttribute('aria-pressed', 'true');

  await press(page, button(nav(page), t.nav.all), 'Enter');
  const dropDown = button(page, `${t.channels.categories}: ${TITLE.study}`);
  await press(page, dropDown, 'Enter');
  const choices = page.getByRole('dialog', { name: `${t.channels.categories}: ${TITLE.study}` });
  await tabTo(page, choices.getByRole('searchbox', { name: t.categories.filter }));
  await page.keyboard.type('stu');
  await press(page, checkbox(choices, 'Study'), 'Space');
  await expect(checkbox(choices, 'Study')).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(choices).toBeHidden();
  await expect(dropDown).toBeFocused();

  await press(page, button(nav(page), t.nav.home), 'Enter');
  const home = button(page.getByRole('group', { name: t.feed.favourites }), 'Study');
  await press(page, home, 'Space');
  await expect(home).toHaveAttribute('aria-pressed', 'true');
  await press(page, button(page, t.feed.rows), 'Enter');
  await expect(button(page, t.feed.rows)).toHaveAttribute('aria-pressed', 'true');

  await press(page, button(nav(page), 'Study'), 'Enter');
  await press(page, button(page, TITLE.rain), 'Enter');
  await expect.poll(() => page.evaluate(() => window.__opened)).toEqual(['https://www.youtube.com/watch?v=study1_fixt']);
  await press(page, checkbox(page, t.feed.hideWatched), 'Space');
  await press(page, watched(page, TITLE.rain), 'Space');
  await expect(button(page, TITLE.rain)).toHaveCount(0);

  await press(page, button(nav(page), t.nav.all), 'Enter');
  await press(page, tab(page, t.tabs.videos), 'Enter');
  await expect(tab(page, t.tabs.videos)).toHaveAttribute('aria-pressed', 'true');
});

test('V-V-03 N7 keyboard only: the video menu, and where focus goes when it closes', async ({ page }) => {
  await openApp(page, sample());
  const more = button(page, `${t.feed.more}: ${TITLE.match}`);
  const menu = page.getByRole('dialog', { name: TITLE.match, exact: true });
  await press(page, more, 'Enter');
  await press(page, checkbox(menu, t.nav.watchLater), 'Space');
  await expect(checkbox(menu, t.nav.watchLater)).toBeChecked();
  await tabTo(page, menu.getByRole('textbox', { name: t.playlists.name }));
  await page.keyboard.type('Trips');
  await press(page, button(menu, t.playlists.create), 'Enter');
  await expect(checkbox(menu, 'Trips')).toBeChecked();
  const study = checkbox(menu.getByRole('group', { name: t.menu.categories(TITLE.sport) }), 'Study');
  await press(page, study, 'Space');
  await expect(study).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(more).toBeFocused();
  await press(page, more, 'Enter');
  await press(page, button(menu, t.menu.close), 'Enter');
  await expect(more).toBeFocused();
  // Removing it from the view being shown moves focus to the video that takes its place.
  await press(page, button(nav(page), t.nav.watchLater), 'Enter');
  await press(page, more, 'Enter');
  await press(page, checkbox(menu, t.nav.watchLater), 'Space');
  if (await menu.isVisible()) await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { level: 1 }), 'no video left: the heading').toBeFocused();
});

test('N7 keyboard only: rename, reorder, delete, settings, backup and files', async ({ page }) => {
  const seed = sample();
  seed.data.categories.push({ id: 'c-chill', name: 'Chill', color: 'blue', favourite: false });
  // Listen from the start: Chrome needs a moment before it reports file windows, and a key press can win that race.
  const seen: string[] = [];
  page.on('download', () => seen.push('download'));
  page.on('filechooser', () => seen.push('filechooser'));
  await openApp(page, seed);
  await press(page, button(nav(page), t.nav.manageCategories), 'Enter');
  const up = button(page, `${t.categories.moveUp}: Chill`);
  await press(page, up, 'Enter');
  await expect(nav(page).getByRole('button').nth(1)).toHaveText('Chill');
  await expect(up, 'focus stays on the moved category').toBeFocused();
  const down = button(page, `${t.categories.moveDown}: Chill`);
  await press(page, down, 'Enter');
  await expect(nav(page).getByRole('button').nth(1)).toHaveText('Study');
  await expect(down).toBeFocused();

  await press(page, button(page, `${t.categories.rename}: Chill`), 'Enter');
  await expect(page.getByRole('textbox', { name: t.categories.newName('Chill') })).toBeFocused();
  await page.keyboard.type('Calm');
  await page.keyboard.press('Enter');
  await expect(button(page, `${t.categories.rename}: Calm`)).toBeFocused();

  await press(page, button(page, `${t.categories.remove}: Calm`), 'Enter');
  await press(page, button(page.getByRole('dialog'), t.categories.confirmDeleteButton), 'Enter');
  await expect(button(nav(page), 'Calm')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 }), 'focus moves to the page heading').toBeFocused();

  await press(page, button(nav(page), t.nav.settings), 'Enter');
  const theme = page.getByRole('combobox', { name: t.settings.theme, exact: true });
  await tabTo(page, theme);
  await tabTo(page, page.getByRole('combobox', { name: 'Study', exact: true }));
  await tabTo(page, button(page, t.settings.refreshAll));
  await press(page, checkbox(page, t.settings.showShorts), 'Space');
  await press(page, checkbox(page, t.settings.markWatchedOnOpen), 'Space');
  await press(page, button(page, t.settings.exportBackup), 'Enter');
  await expect.poll(() => seen).toEqual(['download']);
  await page.getByLabel(t.settings.importBackup).focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => seen).toEqual(['download', 'filechooser']);
});

test('N7 keyboard focus stays near a video that leaves the list', async ({ page }) => {
  const seed = sample();
  seed.data.settings.markWatchedOnOpen = true;
  seed.data.settings.hideWatchedIn = ['home'];
  await openApp(page, seed);
  await press(page, button(page, TITLE.match), 'Enter');
  await expect(button(page, TITLE.match)).toHaveCount(0);
  await expect(button(page, TITLE.rain)).toBeFocused();
  await press(page, watched(page, TITLE.rain), 'Space');
  await expect(watched(page, TITLE.notes)).toBeFocused();
  await press(page, checkbox(page, t.feed.hideWatched), 'Space');
  await expect(button(page, TITLE.match)).toBeVisible();
  await press(page, button(page, t.feed.refresh), 'Enter');
  await expect(page.getByText(t.feed.lastUpdated('now'))).toBeVisible();
});

test('N7 choosing a view from the narrow menu moves focus to its heading', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await openApp(page);
  const heading = page.getByRole('heading', { level: 1 });
  await press(page, button(page, t.nav.menu), 'Enter');
  await press(page, button(nav(page), t.nav.settings), 'Enter');
  await expect(heading).toHaveText(t.nav.settings);
  await expect(heading).toBeFocused();
  await press(page, button(page, t.nav.menu), 'Enter');
  await press(page, button(nav(page), t.nav.all), 'Enter');
  await expect(heading).toBeFocused();
  await press(page, button(page, t.nav.menu), 'Enter');
  await press(page, button(nav(page), t.nav.home), 'Enter');
  await press(page, button(page, t.feed.addChannels), 'Enter');
  await expect(heading).toHaveText(t.headings.all);
  await expect(heading).toBeFocused();
});

test('N7 the confirmation dialog starts on Cancel, keeps focus, and Escape gives it back', async ({ page }) => {
  await openApp(page, sample());
  await goTo(page, t.nav.all);
  const remove = button(page, `${t.channels.remove}: ${TITLE.study}`);
  await press(page, remove, 'Enter');
  const dialog = page.getByRole('dialog', { name: t.channels.confirmRemove(TITLE.study) });
  await expect(button(dialog, t.cancel)).toBeFocused();
  for (const key of ['Tab', 'Tab', 'Tab', 'Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab']) {
    await page.keyboard.press(key);
    // A native modal dialog may hand focus to the browser itself (body), never to the page behind.
    expect(await dialog.evaluate((el) => el.contains(document.activeElement) || document.activeElement === document.body)).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(remove).toBeFocused();
  await expect(remove).toBeVisible();
});

test('N7 removing, deleting and importing ask first, and Cancel changes nothing', async ({ page }) => {
  const seed = sample();
  seed.data.playlists = [{ id: 'p-trips', name: 'Trips', videos: [] }];
  await openApp(page, seed);
  const stored = () => page.evaluate(() => localStorage.getItem('youtube-sorter:data'));
  const before = await stored();
  const cancel = async () => {
    await expect(page.getByRole('dialog')).toBeVisible();
    await button(page.getByRole('dialog'), t.cancel).click();
    await expect(page.getByRole('dialog')).toBeHidden();
    expect(await stored()).toBe(before);
  };
  await goTo(page, t.nav.all);
  await button(page, `${t.channels.remove}: ${TITLE.study}`).click();
  await cancel();
  await goTo(page, t.nav.manageCategories);
  await button(page, `${t.categories.remove}: Study`).click();
  await cancel();
  await goTo(page, t.nav.managePlaylists);
  await button(page, `${t.categories.remove}: Trips`).click();
  await cancel();
  await goTo(page, t.nav.settings);
  await page.getByLabel(t.settings.importBackup).setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ app: 'youtube-sorter', exportedAt: '2026-12-01T00:00:00Z', ...sample().data, channels: [] })),
  });
  await cancel();
});

test('N7 a double click never confirms a removal', async ({ page }) => {
  await page.setViewportSize({ width: 480, height: 740 });
  await openApp(page, sample());
  await goTo(page, t.nav.all);
  // Find where the confirm button appears, then put a removal button under the same point.
  const remove = button(page, `${t.channels.remove}: ${TITLE.study}`);
  await remove.click();
  const box = await button(page.getByRole('dialog'), t.channels.confirmRemoveButton).boundingBox();
  await page.keyboard.press('Escape');
  if (!box) throw new Error('no confirm button');
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await remove.evaluate((el, { x, y }) => Object.assign(el.style, { position: 'fixed', left: `${x - 20}px`, top: `${y - 20}px` }), point);
  await page.mouse.click(point.x, point.y, { clickCount: 2, delay: 40 });
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.locator('main li').filter({ hasText: TITLE.study })).toHaveCount(1);
});

test('V-W-01 N7 keyboard only: channel warnings open, show the channel and keep a visible focus', async ({ page }) => {
  const seed = sample();
  const feed = seed.cache.feeds[STUDY];
  if (!feed) throw new Error('no study feed');
  feed.failed = 'notFound';
  await openApp(page, seed);
  await expect(warnings(page, 1)).toHaveAttribute('aria-expanded', 'false');
  await press(page, warnings(page, 1), 'Enter');
  await press(page, button(warningList(page, 1), `${t.warnings.showChannel}: ${TITLE.study}`), 'Enter');
  await expect(channelItem(page, TITLE.study)).toBeVisible();
});

test('N7 dismissing a notice moves focus to the page heading', async ({ page }) => {
  await openApp(page, { data: '{bad' });
  await press(page, button(page, t.notices.dismiss), 'Enter');
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
});

const LONG_CATEGORY = 'W'.repeat(50);
const LONG_WORD = 'Extraordinarily'.repeat(7);

const LONG_PLAYLIST = 'P'.repeat(50);

/** Long names, every colour, a Short, saved videos and a failed channel, so every kind of text is on screen. */
function crowded() {
  const seed = sample();
  seed.data.categories = COLORS.map((color, i) => ({
    id: i === 0 ? 'c-study' : `c-${color}`,
    name: i === 0 ? LONG_CATEGORY : i === 1 ? 'A rather long category name with several words in' : `Category ${color}`,
    color,
    favourite: true,
  }));
  seed.data.channels = [
    { id: STUDY, title: LONG_WORD, categoryIds: seed.data.categories.map((c) => c.id) },
    { id: SPORT, title: TITLE.sport, categoryIds: [] },
  ];
  seed.data.settings.showShorts = true;
  const study = seed.cache.feeds[STUDY];
  const first = study?.videos[0];
  if (!study || !first) throw new Error('sample has no study videos');
  first.title = `${LONG_WORD} ${'and a very long title '.repeat(5)}`;
  first.views = 1_234_567;
  first.likes = 8_900;
  study.failed = 'notFound';
  const saved = {
    ...first,
    channelTitle: LONG_WORD,
    thumbnail: `https://i.ytimg.com/vi/${first.id}/mqdefault.jpg`,
    url: `https://www.youtube.com/watch?v=${first.id}`,
    addedAt: '2026-12-22T00:00:00Z',
  };
  seed.data.watchLater = [saved];
  seed.data.playlists = [{ id: 'p-long', name: LONG_PLAYLIST, videos: [saved] }];
  return seed;
}

const VIEWS = [
  t.nav.home, LONG_CATEGORY, t.nav.watchLater, LONG_PLAYLIST, t.nav.all, t.nav.uncategorised,
  t.nav.manageCategories, t.nav.managePlaylists, t.nav.settings,
];

/** No sideways scrolling, and no visible control sticking out of the window. */
async function expectFits(page: Page, where: string) {
  const problems = await page.evaluate(() => {
    const root = document.documentElement;
    const found = root.scrollWidth > root.clientWidth ? [`page scrolls: ${root.scrollWidth} > ${root.clientWidth}`] : [];
    for (const el of document.querySelectorAll('button, input, select, textarea, a[href]')) {
      if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      const box = el.getBoundingClientRect();
      if (box.width <= 1 || box.height <= 1) continue;
      if (box.left < -0.5 || box.right > root.clientWidth + 0.5) {
        found.push(`${el.tagName} "${el.getAttribute('aria-label') ?? el.textContent}" ${box.left}..${box.right}`);
      }
    }
    return found;
  });
  expect(problems, where).toEqual([]);
}

async function checkViews(page: Page, check: (view: string) => Promise<void>, seed = crowded()) {
  await openApp(page, seed);
  for (const view of VIEWS) {
    await goTo(page, view);
    await check(view);
  }
  for (const view of [t.nav.all, t.nav.uncategorised]) {
    await goToVideos(page, view);
    await check(`${view}, videos`);
  }
  await goTo(page, t.nav.home);
  await button(page.getByRole('group', { name: t.feed.favourites }), LONG_CATEGORY).click();
  await check('Home, a favourite selected');
  await button(page, t.feed.rows).click();
  await check('Home, list layout');
  await warnings(page, 1).click();
  await expect(warningList(page, 1)).toBeVisible();
  await check('warnings open');
  await warnings(page, 1).click();
  await openMenu(page, `${LONG_WORD} ${'and a very long title '.repeat(5)}`.trim());
  await check('video menu');
  await page.keyboard.press('Escape');
  await goTo(page, t.nav.all);
  await tab(page, t.tabs.channels).click();
  await button(page, `${t.channels.categories}: ${LONG_WORD}`).click();
  await check('category drop-down');
  await page.keyboard.press('Escape');
}

for (const width of [360, 768, 1280, 1920]) {
  test(`N7 every view fits a ${width}px wide window`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await checkViews(page, (view) => expectFits(page, view));
  });
}

for (const scale of [1.25, 1.5]) {
  test.describe(`scaling ${scale}`, () => {
    test.use({ viewport: { width: Math.round(1280 / scale), height: Math.round(800 / scale) }, deviceScaleFactor: scale });
    test(`N7 every view fits at ${scale * 100}% display scaling`, async ({ page }) => {
      await checkViews(page, (view) => expectFits(page, view));
    });
  });
}

/** Visible text below 4.5:1. Colours are blended on a canvas, so any CSS colour syntax and alpha work. */
function lowContrast() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const draw = canvas.getContext('2d', { willReadFrequently: true });
  if (!draw) throw new Error('no canvas');
  const probe = document.body.appendChild(document.createElement('div'));
  probe.style.background = 'Canvas';
  const base = getComputedStyle(probe).backgroundColor;
  probe.remove();
  const paint = (colour: string) => {
    draw.fillStyle = colour;
    draw.fillRect(0, 0, 1, 1);
  };
  const luminance = () => {
    const [r = 0, g = 0, b = 0] = [...draw.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => {
      const c = v / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const found: string[] = [];
  let checked = 0;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const text = walker.currentNode.textContent?.trim();
    const el = walker.currentNode.parentElement;
    if (!text || !el || el.closest(':disabled, [aria-disabled="true"], script, style, option')) continue;
    if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    const box = el.getBoundingClientRect();
    if (box.width <= 1 || box.height <= 1) continue;
    const layers: string[] = [];
    for (let node: Element | null = el; node; node = node.parentElement) layers.unshift(getComputedStyle(node).backgroundColor);
    paint(base);
    layers.forEach(paint);
    const behind = luminance();
    paint(getComputedStyle(el).color);
    const front = luminance();
    const ratio = (Math.max(front, behind) + 0.05) / (Math.min(front, behind) + 0.05);
    checked++;
    if (ratio < 4.5) found.push(`${ratio.toFixed(2)} "${text.slice(0, 40)}"`);
  }
  if (checked === 0) found.push('no text found');
  return found;
}

for (const theme of ['light', 'dark'] as const) {
  for (const chosen of [false, true]) {
    test(`N7 V-C-04 text contrast is at least 4.5:1 in the ${theme} theme, ${chosen ? 'chosen in Settings' : 'from the system'}`, async ({ page }) => {
      // A chosen theme must win over the opposite system scheme.
      const other = theme === 'light' ? 'dark' : 'light';
      await page.emulateMedia({ colorScheme: chosen ? other : theme });
      const seed = crowded();
      if (chosen) seed.data.settings.theme = theme;
      await checkViews(page, async (view) => expect(await page.evaluate(lowContrast), view).toEqual([]), seed);
      await button(page, `${t.channels.remove}: ${TITLE.sport}`).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      expect(await page.evaluate(lowContrast), 'dialog').toEqual([]);
    });
  }
}
