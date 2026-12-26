import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Locator, type Page } from '@playwright/test';
import { emptyCache, emptyData, type FeedCache, type UserData, type Video } from '../../src/core/model';
import { t } from '../../src/strings';

export const NOW = '2026-12-23T12:00:00Z';
export const STUDY = 'UCstudyFixture0000000000';
export const SPORT = 'UCsportFixture0000000000';
export const WORLD = 'UCworldFixture0000000000';

export const TITLE = {
  study: 'Quiet Study Room',
  sport: 'Harbour Football',
  rain: 'Two hours of rain for reading',
  notes: 'How to take better notes',
  desk: 'Desk tour in 30 seconds',
  match: 'Match highlights: Harbour 3–1 Hillside',
};

export const fixturePath = (path: string) => join(import.meta.dirname, '../fixtures', path);
export const fixture = (path: string) => readFileSync(fixturePath(path), 'utf8');

const video = (id: string, channelId: string, title: string, published: string, isShort = false): Video => ({
  id,
  channelId,
  title,
  published,
  isShort,
  views: null,
  likes: null,
});

export const UPDATED = '2026-12-23T11:00:00Z';

/** Two channels: Study (category "Study") and Sport (uncategorised), with cached videos. */
export function sample(): { data: UserData; cache: FeedCache } {
  const data = emptyData();
  data.categories = [{ id: 'c-study', name: 'Study', color: 'teal', favourite: false }];
  data.channels = [
    { id: STUDY, title: TITLE.study, categoryIds: ['c-study'] },
    { id: SPORT, title: TITLE.sport, categoryIds: [] },
  ];
  const cache = emptyCache();
  cache.feeds = {
    [STUDY]: {
      failed: null,
      updated: UPDATED,
      videos: [
        video('study1_fixt', STUDY, TITLE.rain, '2026-12-20T08:00:00Z'),
        video('study2_fixt', STUDY, TITLE.notes, '2026-12-17T08:00:00Z'),
        video('study3_fixt', STUDY, TITLE.desk, '2026-12-14T08:00:00Z', true),
      ],
    },
    [SPORT]: { failed: null, updated: UPDATED, videos: [video('sport1_fixt', SPORT, TITLE.match, '2026-12-20T09:00:00Z')] },
  };
  return { data, cache };
}

/** A string is stored as is, to seed damaged files. */
export interface Seed {
  data?: UserData | string;
  cache?: FeedCache | string;
}

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="#678"/></svg>';

declare global {
  interface Window {
    __opened: string[];
  }
}

/** Fixed clock, stubbed thumbnails and window.open, storage seeded once (reloads keep changes). */
export async function openApp(page: Page, seed: Seed = {}): Promise<void> {
  await page.clock.setFixedTime(new Date(NOW));
  await page.route('https://i.ytimg.com/**', (route) => route.fulfill({ contentType: 'image/svg+xml', body: SVG }));
  const files = Object.entries(seed).map(([name, value]) => [
    `youtube-sorter:${name}`,
    typeof value === 'string' ? value : JSON.stringify(value),
  ]);
  await page.addInitScript((entries) => {
    window.__opened = [];
    window.open = (url) => {
      window.__opened.push(String(url));
      return null;
    };
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    for (const [key, value] of entries) localStorage.setItem(key as string, value as string);
  }, files);
  await page.goto('/');
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
}

export const button = (scope: Page | Locator, name: string) => scope.getByRole('button', { name, exact: true });
export const checkbox = (scope: Page | Locator, name: string) => scope.getByRole('checkbox', { name, exact: true });
export const nav = (page: Page) => page.getByRole('navigation', { name: t.nav.label });

/** Opens a view from the left bar, through the Menu button on narrow screens. */
export async function goTo(page: Page, name: string): Promise<void> {
  const menu = button(page, t.nav.menu);
  if ((await menu.isVisible()) && (await menu.getAttribute('aria-expanded')) !== 'true') await menu.click();
  await button(nav(page), name).click();
  const heading = name === t.nav.all ? t.headings.all : name;
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText(heading);
}

/** The Channels / Videos switch of All and Uncategorised. */
export const tab = (page: Page, name: string) => button(page.getByRole('group', { name: t.tabs.label }), name);

export async function goToVideos(page: Page, name: string = t.nav.all): Promise<void> {
  await goTo(page, name);
  await tab(page, t.tabs.videos).click();
}

/** Opens the 3-dots menu of a video and returns it. */
export async function openMenu(page: Page, title: string): Promise<Locator> {
  await button(page, `${t.feed.more}: ${title}`).click();
  const menu = page.getByRole('dialog', { name: title, exact: true });
  await expect(menu).toBeVisible();
  return menu;
}

export async function toggleWatchLater(page: Page, title: string): Promise<void> {
  const menu = await openMenu(page, title);
  await checkbox(menu, t.nav.watchLater).click();
  // The menu may already be gone if the video left the list.
  if (await menu.isVisible()) await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
}

/** Channel ids of the feeds requested from now on. Call before the action that causes them. */
export function feedRequests(page: Page): string[] {
  const ids: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname === '/__yt/feeds/videos.xml') ids.push(url.searchParams.get('channel_id') ?? '');
  });
  return ids;
}

export const warnings = (page: Page, n: number) => page.getByRole('button', { name: t.warnings.title(n) });
export const warningList = (page: Page, n: number) => page.getByRole('list', { name: t.warnings.title(n) });

export const videos = (page: Page) => page.getByRole('list', { name: t.feed.list }).getByRole('listitem');
export const videoItem = (page: Page, title: string) => videos(page).filter({ has: button(page, title) });
export const channels = (page: Page) => page.getByRole('list', { name: t.channels.list, exact: true }).getByRole('listitem');
export const channelItem = (page: Page, title: string) => channels(page).filter({ hasText: title });

/** Expects exactly these video titles, in this order. */
export async function expectVideos(page: Page, titles: string[]): Promise<void> {
  await expect(videos(page)).toHaveCount(titles.length);
  for (const [i, title] of titles.entries()) await expect(button(videos(page).nth(i), title)).toBeVisible();
}

export const watched = (page: Page, title: string) => checkbox(page, `${t.feed.watched}: ${title}`);

/** A string from a template in en.ts, as a pattern that accepts anything in place of its argument. */
export const around = (template: (arg: string) => string) =>
  new RegExp(
    template('\u0000')
      .split('\u0000')
      .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('.+'),
  );
