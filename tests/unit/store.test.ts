import { describe, expect, it, vi } from 'vitest';
import type { ViewItem } from '../../src/core/feed';
import { hidesWatched, lastUpdated, selectView } from '../../src/core/feed';
import { checkPlaylistName, playlistsWith } from '../../src/core/playlists';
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
  };
}

const updated = (store: AppStore, view: View = { kind: 'all' }) => lastUpdated(store.state.data, store.state.cache, view);

const later = (store: AppStore, video: ViewItem, on = true) => store.setInPlaylist('watchLater', video, on);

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
      expect(store.state.cache.feeds[id]).toEqual({ videos: before[id]?.videos, failed, updated: '2026-12-23T10:00:00.000Z' });
    }
    expect(store.state.cache.feeds[TRAIN]).toEqual({
      videos: before[TRAIN]?.videos,
      failed: null,
      updated: '2026-12-24T10:00:00.000Z',
    });
    expect(updated(store)).toBe('2026-12-24T10:00:00.000Z');
  });

  it('Y-Y3-05 marks a channel that never loaded and clears the mark when it works', async () => {
    const { store, answers } = await open([STUDY]);
    answers.set(feedUrl(STUDY), new Error('timeout'));
    await expect(store.refresh()).resolves.toBeUndefined();
    expect(store.state.cache.feeds[STUDY]).toEqual({ videos: [], failed: 'network', updated: null });
    expect(updated(store)).toBeNull();
    answers.clear();
    await store.refresh();
    expect(store.state.cache.feeds[STUDY]?.failed).toBeNull();
    expect(store.state.cache.feeds[STUDY]?.videos).toHaveLength(6);
  });

  it('Y-Y3-06 reopens offline with the last feed and its time, without requests', async () => {
    const fake = await open();
    await fake.store.refresh();
    const { cache } = fake.store.state;
    expect(updated(fake.store)).toBe('2026-12-23T10:00:00.000Z');
    fake.control.offline = true;
    fake.requests.length = 0;
    const again = await reopen(fake, fake.store);
    expect(fake.requests).toEqual([]);
    expect(again.state.cache).toEqual(cache);
    await again.refresh();
    expect(updated(again)).toBe('2026-12-23T10:00:00.000Z');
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
    later(store, item(store, STUDY));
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
    const first = item(store, STUDY);
    later(store, first);
    later(store, first);
    expect(store.state.data.watchLater).toEqual([
      {
        ...store.state.cache.feeds[STUDY]?.videos[0],
        channelTitle: `title ${STUDY}`,
        thumbnail: thumbnailUrl(first.id),
        url: videoUrl(first.id),
        addedAt: '2026-12-23T10:00:00.000Z',
      },
    ]);
    later(store, first, false);
    expect(store.state.data.watchLater).toEqual([]);
  });

  it('Y-Y5-01 removes only the chosen video', async () => {
    const { store } = await open();
    await store.refresh();
    later(store, item(store, STUDY, 0));
    later(store, item(store, STUDY, 1));
    later(store, item(store, STUDY, 0), false);
    expect(store.state.data.watchLater.map((v) => v.id)).toEqual([item(store, STUDY, 1).id]);
  });

  it('Y-Y5-02 keeps the full entry after the video leaves the feed, and after reopening', async () => {
    const fake = await open();
    const { store, answers } = fake;
    await store.refresh();
    const chosen = item(store, STUDY);
    later(store, chosen);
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

  it('V-H-04 is off by default and remembered per view', async () => {
    const fake = await open();
    const all: View = { kind: 'all' };
    const category: View = { kind: 'category', id: 'a' };
    const others: View[] = [
      { kind: 'home', categoryIds: [] },
      { kind: 'category', id: 'b' },
      { kind: 'uncategorised' },
      { kind: 'watchLater' },
      { kind: 'playlist', id: 'p' },
    ];
    for (const view of [all, category, ...others]) expect(hidesWatched(fake.store.state.data, view)).toBe(false);
    fake.store.setHideWatched(category, true);
    fake.store.setHideWatched(category, true);
    const again = await reopen(fake, fake.store);
    expect(hidesWatched(again.state.data, category)).toBe(true);
    for (const view of [all, ...others]) expect(hidesWatched(again.state.data, view)).toBe(false);
    again.setHideWatched(category, false);
    expect(hidesWatched(again.state.data, category)).toBe(false);
    expect(again.state.data.settings.hideWatchedIn).toEqual([]);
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
    later(store, item(store, SPORT));
    store.setWatched('study1_fixt', true);
    store.setHideWatched({ kind: 'all' }, true);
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

/** Answers only when told to, so refreshes can overlap. */
function held() {
  const fake = fakePorts();
  const asked: string[] = [];
  const waiting = new Map<string, () => void>();
  fake.ports.http.getText = (url) => {
    const id = new URL(url).searchParams.get('channel_id') ?? '';
    asked.push(id);
    return new Promise((resolve) => waiting.set(id, () => resolve({ status: 200, body: fixture(`youtube/feeds/${id}.xml`) })));
  };
  const answer = async (id: string) => {
    await vi.waitFor(() => expect(waiting.has(id)).toBe(true));
    waiting.get(id)?.();
    waiting.delete(id);
  };
  return { fake, asked, answer };
}

describe('refreshing part of the channels', () => {
  it('V-R-01 asks only for the channels given', async () => {
    const { store, requests } = await open(ALL);
    await store.refresh([SPORT, COOK]);
    expect([...requests].sort()).toEqual([feedUrl(SPORT), feedUrl(COOK)].sort());
    expect(Object.keys(store.state.cache.feeds).sort()).toEqual([SPORT, COOK].sort());
  });

  it('V-R-01 asks for nothing for an empty list', async () => {
    const { store, requests } = await open(ALL);
    await store.refresh([]);
    expect(requests).toEqual([]);
    expect(store.state.progress).toBeNull();
  });

  it('V-R-02 asks for every channel without a list', async () => {
    const { store, requests } = await open(ALL);
    await store.refresh([SPORT]);
    requests.length = 0;
    await store.refresh();
    expect([...requests].sort()).toEqual(ALL.map(feedUrl).sort());
  });

  it('V-R-03 overlapping refreshes never ask twice for a channel loading or loaded in the run', async () => {
    const { fake, asked, answer } = held();
    const { store } = await open(ALL, fake);
    const first = store.refresh([STUDY, SPORT]);
    await answer(STUDY);
    await vi.waitFor(() => expect(store.state.cache.feeds[STUDY]).toBeDefined());
    const second = store.refresh([STUDY, SPORT, GAMES]);
    await answer(SPORT);
    await answer(GAMES);
    await Promise.all([first, second]);
    expect([...asked].sort()).toEqual([STUDY, SPORT, GAMES].sort());
    expect(store.state.cache.feeds[GAMES]).toBeDefined();
    expect(store.state.progress).toBeNull();

    const next = store.refresh([STUDY]);
    await answer(STUDY);
    await next;
    expect(asked.filter((id) => id === STUDY)).toHaveLength(2);
  });

  it('V-R-01 V-R-03 covers() tells whether a refresh of these channels would ask for anything', async () => {
    const { fake, answer } = held();
    const { store } = await open(ALL, fake);
    expect(store.covers([STUDY])).toBe(false);
    const run = store.refresh([STUDY, SPORT]);
    await answer(STUDY);
    await vi.waitFor(() => expect(store.state.cache.feeds[STUDY]).toBeDefined());
    expect(store.covers([STUDY, SPORT])).toBe(true);
    expect(store.covers([STUDY, GAMES])).toBe(false);
    await answer(SPORT);
    await run;
    expect(store.covers([STUDY])).toBe(false);
  });

  it('V-R-04 refreshing some channels does not make the others look fresh', async () => {
    const { store, at } = await open();
    await store.refresh();
    at('2026-12-24T10:00:00.000Z');
    await store.refresh([STUDY]);
    expect(store.state.cache.feeds[STUDY]?.updated).toBe('2026-12-24T10:00:00.000Z');
    expect(store.state.cache.feeds[SPORT]?.updated).toBe('2026-12-23T10:00:00.000Z');
    expect(updated(store)).toBe('2026-12-23T10:00:00.000Z');
  });
});

describe('opening a video', () => {
  it('Y-Y4-01 V-W-01 a browser that does not open becomes a warning, which goes when it works again', async () => {
    const fake = fakePorts();
    const { open: works } = fake.ports.links;
    fake.ports.links.open = () => Promise.reject(new Error('no browser'));
    const store = new AppStore(fake.ports);
    await store.init();
    store.setMarkWatchedOnOpen(true);
    await store.openVideo('study1_fixt');
    expect(store.state.notices).toEqual([{ code: 'openFailed' }]);
    expect(store.state.data.watched).toEqual([]);
    fake.ports.links.open = works;
    await store.openVideo('study1_fixt');
    expect(store.state.notices).toEqual([]);
  });
});

describe('playlists', () => {
  const names = (store: AppStore) => store.state.data.playlists.map((p) => p.name);
  const idOf = (store: AppStore, index = 0) => store.state.data.playlists[index]?.id ?? '';
  const videos = (store: AppStore, id: string) =>
    selectView(store.state.data, store.state.cache, { kind: 'playlist', id }).items.map((v) => v.id);

  it('V-P-01 creates, renames and deletes, and saves it', async () => {
    const fake = await open();
    await fake.store.refresh();
    expect(fake.store.createPlaylist('  Music  ')).toBeNull();
    expect(fake.store.createPlaylist('Films', item(fake.store, STUDY))).toBeNull();
    expect(names(fake.store)).toEqual(['Music', 'Films']);
    expect(videos(fake.store, idOf(fake.store, 1))).toEqual(['study1_fixt']);
    expect(fake.store.renamePlaylist(idOf(fake.store), 'Songs')).toBeNull();
    fake.store.deletePlaylist(idOf(fake.store, 1));
    const again = await reopen(fake, fake.store);
    expect(names(again)).toEqual(['Songs']);
  });

  it.each([
    ['x'.repeat(50), false, null],
    ['🎵'.repeat(50), false, null],
    ['', false, 'length'],
    ['   ', false, 'length'],
    ['x'.repeat(51), false, 'length'],
    [' mUSIC ', false, 'duplicate'],
    ['music', true, null],
    ['watch LATER', false, 'duplicate'],
    ['Watch later', true, 'duplicate'],
  ])('V-P-01 checks the name %j (renaming itself: %s): %s', (name, renaming, problem) => {
    const data = { ...emptyData(), playlists: [{ id: 'p', name: 'Music', videos: [] }] };
    expect(checkPlaylistName(data, name, renaming ? 'p' : undefined)).toBe(problem);
  });

  it('V-P-01 refuses a bad name in the store and changes nothing', async () => {
    const { store } = await open();
    store.createPlaylist('Music');
    expect(store.createPlaylist('MUSIC')).toBe('duplicate');
    expect(store.renamePlaylist(idOf(store), ' ')).toBe('length');
    store.deletePlaylist('nope');
    expect(names(store)).toEqual(['Music']);
  });

  it('V-P-02 keeps videos after they leave the feed, their channel is removed and the app reopens', async () => {
    const fake = await open();
    const { store, answers } = fake;
    await store.refresh();
    store.createPlaylist('Music', item(store, STUDY));
    store.setInPlaylist(idOf(store), item(store, SPORT), true);
    const entry = structuredClone(store.state.data.playlists);
    expect(entry[0]?.videos).toHaveLength(2);
    expect(entry[0]?.videos.find((v) => v.id === 'study1_fixt')).toMatchObject({
      channelTitle: `title ${STUDY}`,
      thumbnail: thumbnailUrl('study1_fixt'),
      url: videoUrl('study1_fixt'),
    });
    answers.set(feedUrl(STUDY), { status: 200, body: fixture(`youtube/feeds/${STUDY}.xml`).replace(/<entry>[\s\S]*?<\/entry>/, '') });
    await store.refresh();
    store.removeChannel(SPORT);
    const again = await reopen(fake, store);
    expect(again.state.data.playlists).toEqual(entry);
    expect(videos(again, idOf(again))).toHaveLength(2);
  });

  it('V-P-02 shows newer numbers from the feed for a saved video, and keeps the saved ones otherwise', async () => {
    const { store } = await open();
    await store.refresh();
    store.createPlaylist('Music', { ...item(store, STUDY), views: 1, likes: 2 });
    const view: View = { kind: 'playlist', id: idOf(store) };
    expect(selectView(store.state.data, store.state.cache, view).items[0]).toMatchObject({ views: 3400000, likes: 1200 });
    expect(selectView(store.state.data, emptyCache(), view).items[0]).toMatchObject({ views: 1, likes: 2 });
  });

  it('V-P-02 puts a video in several lists, once each, and takes it out', async () => {
    const { store } = await open();
    await store.refresh();
    const video = item(store, STUDY);
    store.createPlaylist('Music', video);
    store.setInPlaylist(idOf(store), video, true);
    later(store, video);
    expect(playlistsWith(store.state.data, video.id).sort()).toEqual([idOf(store), 'watchLater'].sort());
    expect(store.state.data.playlists[0]?.videos).toHaveLength(1);
    store.setInPlaylist(idOf(store), video, false);
    store.setInPlaylist('nope', video, true);
    expect(playlistsWith(store.state.data, video.id)).toEqual(['watchLater']);
  });

  it('V-P-03 shows each playlist on its own, last added first', async () => {
    const { store, at } = await open();
    await store.refresh();
    const [newer, older] = [item(store, STUDY, 0), item(store, STUDY, 1)];
    store.createPlaylist('Music', newer);
    at('2026-12-24T10:00:00.000Z');
    store.setInPlaylist(idOf(store), older, true);
    store.createPlaylist('Films');
    expect(videos(store, idOf(store))).toEqual([older.id, newer.id]);
    expect(videos(store, idOf(store, 1))).toEqual([]);
    expect(videos(store, 'nope')).toEqual([]);
  });
});

describe('what the new settings keep', () => {
  it('V-D-02 keeps playlists, favourites, colours, theme and layout after a restart', async () => {
    const fake = await open();
    const { store } = fake;
    await store.refresh();
    store.createCategory('Focus');
    const id = store.state.data.categories[0]?.id ?? '';
    store.setFavourite(id, true);
    store.setCategoryColor(id, 'brown');
    store.createPlaylist('Music', item(store, STUDY));
    store.setTheme('dark');
    store.setLayout('list');
    const { data } = store.state;
    const again = await reopen(fake, store);
    expect(again.state.data).toEqual(data);
    expect(again.state.data.categories[0]).toMatchObject({ favourite: true, color: 'brown' });
    expect(again.state.data.playlists[0]?.videos).toHaveLength(1);
    expect(again.state.data.settings).toMatchObject({ theme: 'dark', layout: 'list' });
    expect(again.state.notices).toEqual([]);
  });
});
