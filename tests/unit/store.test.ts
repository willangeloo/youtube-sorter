import { describe, expect, it } from 'vitest';
import type { ViewItem } from '../../src/core/feed';
import { hidesWatched } from '../../src/core/feed';
import { emptyCache, emptyData, feedUrl, thumbnailUrl, videoUrl, type UserData, type View } from '../../src/core/model';
import { AppStore, type State } from '../../src/core/store';
import { COOK, GAMES, SPORT, STUDY, TRAIN, WORLD, fakePorts, fixture } from './helpers';

const ALL = [STUDY, SPORT, GAMES, WORLD, COOK, TRAIN];

const withChannels = (ids: string[]): UserData => ({
  ...emptyData(),
  channels: ids.map((id) => ({ id, title: `title ${id}`, categoryIds: [] })),
});

async function open(ids: string[] = [STUDY, SPORT], fake = fakePorts()) {
  if (!fake.files.has('data')) fake.files.set('data', JSON.stringify(withChannels(ids)));
  let time = new Date('2026-12-23T10:00:00.000Z');
  const store = new AppStore(fake.ports, { now: () => time });
  await store.init();
  const at = (iso: string) => (time = new Date(iso));
  return { ...fake, store, at };
}

async function reopen(fake: ReturnType<typeof fakePorts>, store: AppStore) {
  await store.flush();
  const again = new AppStore(fake.ports);
  await again.init();
  return again;
}

function item(store: AppStore, channelId: string, index = 0): ViewItem {
  const video = store.state.cache.feeds[channelId]?.videos[index];
  if (!video) throw new Error('no video in the cache');
  return {
    ...video,
    channelTitle: `title ${channelId}`,
    thumbnail: thumbnailUrl(video.id),
    watched: false,
    inWatchLater: store.state.data.watchLater.some((v) => v.id === video.id),
  };
}

describe('refresh', () => {
  it('Y-Y3-04 fetches every feed, 6 at a time, and reports progress', async () => {
    const ids = Array.from({ length: 14 }, (_, i) => `UC${String(i).padStart(22, '0')}`);
    const fake = fakePorts();
    let running = 0;
    let most = 0;
    const urls: string[] = [];
    fake.ports.http.getText = async (url) => {
      urls.push(url);
      most = Math.max(most, ++running);
      await new Promise((resolve) => setTimeout(resolve, 2));
      running--;
      return { status: 200, body: fixture(`youtube/feeds/${COOK}.xml`) };
    };
    const { store } = await open(ids, fake);
    const seen: State['progress'][] = [];
    store.subscribe(() => seen.push(store.state.progress && { ...store.state.progress }));
    await Promise.all([store.refresh(), store.refresh()]);
    expect(most).toBe(6);
    expect(new Set(urls)).toEqual(new Set(ids.map(feedUrl)));
    expect(seen).toContainEqual({ done: 0, total: 14 });
    expect(seen.some((p) => p && p.done > 0 && p.done < p.total)).toBe(true);
    expect(store.state.progress).toBeNull();
  });

  it('Y-Y3-04 a refresh during another one asks for nothing again', async () => {
    const ids = Array.from({ length: 12 }, (_, i) => `UC${String(i).padStart(22, '0')}`);
    const { store, requests } = await open(ids);
    let second: Promise<void> | undefined;
    store.subscribe(() => {
      if (store.state.progress?.done === 6) second ??= store.refresh();
    });
    await store.refresh();
    await second;
    expect(second).toBeDefined();
    expect(requests).toHaveLength(12);
  });

  it('Y-Y3-04 does nothing without channels', async () => {
    const { store, requests } = await open([]);
    await store.refresh();
    expect(requests).toEqual([]);
    expect(store.state.progress).toBeNull();
  });

  it('Y-Y3-05 marks failed channels, keeps their videos and loads the others', async () => {
    const { store, answers, at } = await open(ALL);
    await store.refresh();
    const before = structuredClone(store.state.cache.feeds);
    answers.set(feedUrl(STUDY), { status: 404, body: '' });
    answers.set(feedUrl(SPORT), new Error('timeout'));
    answers.set(feedUrl(GAMES), { status: 200, body: '<feed><entry>' });
    answers.set(feedUrl(WORLD), { status: 500, body: '' });
    answers.set(feedUrl(COOK), { status: 200, body: '<html><body>not a feed</body></html>' });
    at('2026-12-24T10:00:00.000Z');
    await store.refresh();
    const reasons = { [STUDY]: 'notFound', [SPORT]: 'network', [GAMES]: 'badFeed', [WORLD]: 'network', [COOK]: 'badFeed' };
    for (const [id, failed] of Object.entries(reasons)) {
      expect(store.state.cache.feeds[id]).toEqual({ videos: before[id]?.videos, failed });
    }
    expect(store.state.cache.feeds[TRAIN]).toEqual({ videos: before[TRAIN]?.videos, failed: null });
    expect(store.state.cache.lastUpdated).toBe('2026-12-24T10:00:00.000Z');
  });

  it('Y-Y3-05 marks a channel that never loaded and clears the mark when it works', async () => {
    const { store, answers } = await open([STUDY]);
    answers.set(feedUrl(STUDY), new Error('timeout'));
    await expect(store.refresh()).resolves.toBeUndefined();
    expect(store.state.cache.feeds[STUDY]).toEqual({ videos: [], failed: 'network' });
    expect(store.state.cache.lastUpdated).toBeNull();
    answers.clear();
    await store.refresh();
    expect(store.state.cache.feeds[STUDY]?.failed).toBeNull();
    expect(store.state.cache.feeds[STUDY]?.videos).toHaveLength(6);
  });

  it('Y-Y3-06 reopens offline with the last feed and its time, without requests', async () => {
    const fake = await open();
    await fake.store.refresh();
    const { cache } = fake.store.state;
    expect(cache.lastUpdated).toBe('2026-12-23T10:00:00.000Z');
    fake.control.offline = true;
    fake.requests.length = 0;
    const again = await reopen(fake, fake.store);
    expect(fake.requests).toEqual([]);
    expect(again.state.cache).toEqual(cache);
    await again.refresh();
    expect(again.state.cache.lastUpdated).toBe(cache.lastUpdated);
    expect(again.state.cache.feeds[STUDY]?.videos).toEqual(cache.feeds[STUDY]?.videos);
  });

  it('Y-Y3-06 opens with an empty feed and no time on first launch', async () => {
    const { store, control } = await open([]);
    control.offline = true;
    expect(store.state.cache).toEqual(emptyCache());
    expect(store.state.notices).toEqual([]);
  });
});

describe('removing a channel', () => {
  it('Y-Y1-06 drops the channel and its cached feed but keeps Watch later', async () => {
    const fake = await open();
    const { store } = fake;
    await store.refresh();
    store.toggleWatchLater(item(store, STUDY));
    store.removeChannel(STUDY);
    const again = await reopen(fake, store);
    for (const { state } of [store, again]) {
      expect(state.data.channels.map((c) => c.id)).toEqual([SPORT]);
      expect(state.cache.feeds[STUDY]).toBeUndefined();
      expect(state.data.watchLater.map((v) => v.channelId)).toEqual([STUDY]);
    }
  });

  it('Y-Y1-06 ignores an unknown channel id', async () => {
    const { store } = await open();
    store.removeChannel('UCmissing000000000000000');
    expect(store.state.data.channels).toHaveLength(2);
  });
});

describe('opening', () => {
  it('Y-Y4-01 sends the watch address to the link port', async () => {
    const { store, opened } = await open();
    await store.openVideo('study1_fixt');
    expect(opened).toEqual(['https://www.youtube.com/watch?v=study1_fixt']);
  });

  it('Y-Y4-02 does not mark watched by default', async () => {
    const { store } = await open();
    expect(store.state.data.settings.markWatchedOnOpen).toBe(false);
    await store.openVideo('study1_fixt');
    expect(store.state.data.watched).toEqual([]);
  });

  it('Y-Y4-02 marks watched once when the setting is on, and saves both', async () => {
    const fake = await open();
    fake.store.setMarkWatchedOnOpen(true);
    await fake.store.openVideo('study1_fixt');
    await fake.store.openVideo('study1_fixt');
    const again = await reopen(fake, fake.store);
    expect(again.state.data.settings.markWatchedOnOpen).toBe(true);
    expect(again.state.data.watched).toEqual(['study1_fixt']);
  });
});

describe('Watch later', () => {
  it('Y-Y5-01 adds and removes a video with one call', async () => {
    const { store } = await open();
    await store.refresh();
    store.toggleWatchLater(item(store, STUDY));
    const first = item(store, STUDY);
    expect(store.state.data.watchLater).toEqual([
      {
        ...store.state.cache.feeds[STUDY]?.videos[0],
        channelTitle: `title ${STUDY}`,
        thumbnail: thumbnailUrl(first.id),
        url: videoUrl(first.id),
        addedAt: '2026-12-23T10:00:00.000Z',
      },
    ]);
    store.toggleWatchLater(first);
    expect(store.state.data.watchLater).toEqual([]);
  });

  it('Y-Y5-01 removes only the chosen video', async () => {
    const { store } = await open();
    await store.refresh();
    store.toggleWatchLater(item(store, STUDY, 0));
    store.toggleWatchLater(item(store, STUDY, 1));
    store.toggleWatchLater(item(store, STUDY, 0));
    expect(store.state.data.watchLater.map((v) => v.id)).toEqual([item(store, STUDY, 1).id]);
  });

  it('Y-Y5-02 keeps the full entry after the video leaves the feed, and after reopening', async () => {
    const fake = await open();
    const { store, answers } = fake;
    await store.refresh();
    const chosen = item(store, STUDY);
    store.toggleWatchLater(chosen);
    const entry = structuredClone(store.state.data.watchLater);
    const without = fixture(`youtube/feeds/${STUDY}.xml`).replace(/<entry>[\s\S]*?<\/entry>/, '');
    answers.set(feedUrl(STUDY), { status: 200, body: without });
    await store.refresh();
    expect(store.state.cache.feeds[STUDY]?.videos.map((v) => v.id)).not.toContain(chosen.id);
    const again = await reopen(fake, store);
    expect(again.state.data.watchLater).toEqual(entry);
  });
});

describe('watched', () => {
  it('Y-Y6-01 ticks and unticks a video and saves it', async () => {
    const fake = await open();
    fake.store.setWatched('study1_fixt', true);
    fake.store.setWatched('study1_fixt', true);
    fake.store.setWatched('study2_fixt', true);
    let again = await reopen(fake, fake.store);
    expect(again.state.data.watched).toEqual(['study1_fixt', 'study2_fixt']);
    again.setWatched('study1_fixt', false);
    again.setWatched('never_ticked', false);
    again = await reopen(fake, again);
    expect(again.state.data.watched).toEqual(['study2_fixt']);
  });

  it('Y-Y6-02 hides watched by default and remembers the choice per view', async () => {
    const fake = await open();
    const all: View = { kind: 'all' };
    const category: View = { kind: 'category', id: 'a' };
    const others: View[] = [{ kind: 'category', id: 'b' }, { kind: 'uncategorised' }, { kind: 'watchLater' }];
    for (const view of [all, category, ...others]) expect(hidesWatched(fake.store.state.data, view)).toBe(true);
    fake.store.setHideWatched(category, false);
    fake.store.setHideWatched(category, false);
    const again = await reopen(fake, fake.store);
    expect(hidesWatched(again.state.data, category)).toBe(false);
    for (const view of [all, ...others]) expect(hidesWatched(again.state.data, view)).toBe(true);
    again.setHideWatched(category, true);
    expect(hidesWatched(again.state.data, category)).toBe(true);
    expect(again.state.data.settings.showWatchedIn).toEqual([]);
  });
});

describe('storage', () => {
  it('Y-S-01 keeps everything across closing and reopening', async () => {
    const fake = await open();
    const { store } = fake;
    await store.refresh();
    store.createCategory('Focus');
    const id = store.state.data.categories[0]?.id ?? '';
    store.setChannelCategory(STUDY, id, true);
    store.toggleWatchLater(item(store, SPORT));
    store.setWatched('study1_fixt', true);
    store.setHideWatched({ kind: 'all' }, false);
    store.setShowShorts(true);
    store.setMarkWatchedOnOpen(true);
    const { data, cache } = store.state;
    const again = await reopen(fake, store);
    expect(again.state.data).toEqual(data);
    expect(again.state.cache).toEqual(cache);
    expect(again.state.notices).toEqual([]);
  });

  it('Y-S-01 starts empty on first launch', async () => {
    const { ports } = fakePorts();
    const store = new AppStore(ports);
    await store.init();
    expect(store.state.data).toEqual(emptyData());
    expect(store.state.cache).toEqual(emptyCache());
    expect(store.state.notices).toEqual([]);
  });

  it('Y-S-01 reports a failed save once and keeps working', async () => {
    const { store, control } = await open();
    control.failWrites = true;
    store.setWatched('study1_fixt', true);
    await store.flush();
    store.setWatched('study2_fixt', true);
    await store.flush();
    expect(store.state.notices).toEqual([{ code: 'saveFailed' }]);
    expect(store.state.data.watched).toHaveLength(2);
    const [notice] = store.state.notices;
    if (notice) store.dismissNotice(notice);
    expect(store.state.notices).toEqual([]);
  });

  it('Y-S-01 saves a change made at the moment a save ends', async () => {
    for (let steps = 0; steps < 12; steps++) {
      const { store, files } = await open();
      store.setWatched('study1_fixt', true);
      for (let i = 0; i < steps; i++) await Promise.resolve();
      store.setWatched('study2_fixt', true);
      await store.flush();
      expect(JSON.parse(files.get('data') ?? '{}').watched, `after ${steps} steps`).toHaveLength(2);
    }
  });

  it('Y-S-01 saves again what failed before, with the next change', async () => {
    const { store, files, control } = await open();
    control.failWrites = true;
    store.setWatched('study1_fixt', true);
    await store.flush();
    control.failWrites = false;
    await store.refresh();
    await store.flush();
    expect(JSON.parse(files.get('data') ?? '{}').watched).toEqual(['study1_fixt']);
    expect(store.state.notices).toEqual([]);
  });

  it.each([
    ['not JSON', '{"channels":'],
    ['wrong types', JSON.stringify({ ...emptyData(), channels: {} })],
    ['an unknown format', JSON.stringify({ ...emptyData(), formatVersion: 99 })],
    ['unreadable', null],
  ])('Y-S-02 keeps a copy of a data file that is %s and starts empty', async (_, text) => {
    const fake = fakePorts();
    fake.files.set('data', text ?? 'locked');
    if (text === null) fake.unreadable.add('data');
    const { store, files } = await open([], fake);
    expect(store.state.data).toEqual(emptyData());
    expect(store.state.notices).toEqual([{ code: 'badFile', file: 'data', copy: '/data/data.bad.json' }]);
    expect(files.get('data.bad')).toBe(text ?? 'locked');
    store.setShowShorts(true);
    const again = await reopen(fake, store);
    expect(again.state.data.settings.showShorts).toBe(true);
    expect(again.state.notices).toEqual([]);
  });

  it('Y-S-02 never overwrites a bad data file it could not copy', async () => {
    const fake = fakePorts();
    fake.files.set('data', 'garbage');
    fake.control.failCopies = true;
    const { store, files } = await open([], fake);
    expect(store.state.notices).toEqual([{ code: 'badFile', file: 'data', copy: null }]);
    store.createCategory('Focus');
    store.setShowShorts(true);
    await store.flush();
    expect(files.get('data')).toBe('garbage');
  });

  it('Y-S-02 a bad cache does not touch the data', async () => {
    const fake = fakePorts();
    fake.files.set('cache', 'garbage');
    const { store, files } = await open([STUDY], fake);
    expect(store.state.data).toEqual(withChannels([STUDY]));
    expect(store.state.cache).toEqual(emptyCache());
    expect(store.state.notices).toEqual([{ code: 'badFile', file: 'cache', copy: '/data/cache.bad.json' }]);
    expect(files.has('data.bad')).toBe(false);
  });
});
