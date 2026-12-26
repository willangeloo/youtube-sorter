import { describe, expect, it } from 'vitest';
import { findChannels, hidesWatched, lastUpdated, selectView, viewChannels } from '../../src/core/feed';
import { playlistsWith } from '../../src/core/playlists';
import {
  emptyCache,
  emptyData,
  thumbnailUrl,
  videoUrl,
  viewKey,
  type SavedVideo,
  type UserData,
  type Video,
  type View,
} from '../../src/core/model';
import { SPORT, STUDY, WORLD } from './helpers';

const video = (id: string, channelId: string, day: number, title = id, isShort = false): Video => ({
  id,
  channelId,
  title,
  published: `2026-12-${String(day).padStart(2, '0')}T12:00:00+00:00`,
  isShort,
  views: null,
  likes: null,
});

const saved = (v: Video, addedAt: string): SavedVideo => ({
  ...v,
  channelTitle: 'Gone Channel',
  thumbnail: thumbnailUrl(v.id),
  url: videoUrl(v.id),
  addedAt,
});

const all: View = { kind: 'all' };
const study: View = { kind: 'category', id: 'c-study' };
const later: View = { kind: 'watchLater' };

function setup() {
  const data: UserData = {
    ...emptyData(),
    categories: [
      { id: 'c-study', name: 'Study', color: 'teal', favourite: true },
      { id: 'c-chill', name: 'Chill', color: 'blue', favourite: true },
    ],
    channels: [
      { id: STUDY, title: 'Quiet Study Room', categoryIds: ['c-study', 'c-chill'] },
      { id: SPORT, title: 'Harbour Football', categoryIds: [] },
      { id: WORLD, title: 'Café Ñandú ☕', categoryIds: ['c-study'] },
    ],
  };
  const cache = emptyCache();
  cache.feeds = {
    [STUDY]: { videos: [video('a', STUDY, 20, 'Rain'), video('s', STUDY, 18, 'Desk tour', true)], failed: null, updated: '2026-12-20T10:00:00.000Z' },
    [SPORT]: { videos: [video('b', SPORT, 21, 'Match')], failed: null, updated: '2026-12-22T10:00:00.000Z' },
    [WORLD]: { videos: [video('d', WORLD, 10, 'Müsli'), video('c', WORLD, 22, 'Pão')], failed: 'network', updated: '2026-12-01T10:00:00.000Z' },
  };
  return { data, cache };
}

const ids = (data: UserData, cache: ReturnType<typeof emptyCache>, view: View, search?: string) =>
  selectView(data, cache, view, search).items.map((v) => v.id);

describe('selectView', () => {
  it('Y-Y3-01 shows a category’s videos newest first, and every channel’s in All', () => {
    const { data, cache } = setup();
    expect(ids(data, cache, study)).toEqual(['c', 'a', 'd']);
    expect(ids(data, cache, all)).toEqual(['c', 'b', 'a', 'd']);
    expect(selectView(data, cache, study).items[1]).toMatchObject({
      title: 'Rain',
      channelTitle: 'Quiet Study Room',
      thumbnail: thumbnailUrl('a'),
      watched: false,
      views: null,
      likes: null,
    });
  });

  it('Y-Y3-01 shows only channels without a category in Uncategorised', () => {
    const { data, cache } = setup();
    expect(ids(data, cache, { kind: 'uncategorised' })).toEqual(['b']);
  });

  it('Y-Y3-01 shows nothing for an unknown category or a channel with no feed yet', () => {
    const { data, cache } = setup();
    expect(ids(data, cache, { kind: 'category', id: 'nope' })).toEqual([]);
    expect(ids(data, emptyCache(), all)).toEqual([]);
  });

  it('Y-Y3-02 lists a video once, even if it is in two feeds and the channel is in two categories', () => {
    const { data, cache } = setup();
    cache.feeds[WORLD]?.videos.push(video('a', WORLD, 20, 'Rain'));
    expect(ids(data, cache, all)).toEqual(['c', 'b', 'a', 'd']);
    expect(ids(data, cache, study)).toEqual(['c', 'a', 'd']);
    expect(ids(data, cache, { kind: 'category', id: 'c-chill' })).toEqual(['a']);
  });

  it('Y-Y5-03 orders Watch later by when each video was added, newest first', () => {
    const { data, cache } = setup();
    data.watchLater = [
      saved(video('new', SPORT, 22), '2026-12-21T10:00:00Z'),
      saved(video('old', SPORT, 1), '2026-12-23T10:00:00Z'),
      saved(video('mid', SPORT, 10), '2026-12-22T10:00:00Z'),
    ];
    expect(ids(data, emptyCache(), later)).toEqual(['old', 'mid', 'new']);
    expect(selectView(data, cache, later).items[0]).toMatchObject({ channelTitle: 'Gone Channel' });
    expect(playlistsWith(data, 'old')).toEqual(['watchLater']);
  });

  it('Y-Y5-03 is empty when nothing was saved, whatever the feeds hold', () => {
    const { data, cache } = setup();
    expect(ids(data, cache, later)).toEqual([]);
  });

  it('V-H-04 shows watched videos by default, in every view', () => {
    const { data, cache } = setup();
    data.watched = ['a', 'c'];
    const home: View = { kind: 'home', categoryIds: [] };
    for (const view of [home, all, study, later]) expect(hidesWatched(data, view)).toBe(false);
    expect(ids(data, cache, study)).toEqual(['c', 'a', 'd']);
  });

  it('Y-Y6-02 hides watched videos when turned on and counts them', () => {
    const { data, cache } = setup();
    data.watched = ['a', 'c'];
    data.settings.hideWatchedIn = [viewKey(study)];
    const result = selectView(data, cache, study);
    expect(result.items.map((v) => v.id)).toEqual(['d']);
    expect(result.hiddenWatched).toBe(2);
  });

  it('Y-Y6-02 can be turned off for one view only', () => {
    const { data, cache } = setup();
    data.watched = ['a'];
    data.settings.hideWatchedIn = [viewKey(all)];
    expect(hidesWatched(data, study)).toBe(false);
    expect(hidesWatched(data, all)).toBe(true);
    const result = selectView(data, cache, study);
    expect(result.hiddenWatched).toBe(0);
    expect(result.items.find((v) => v.id === 'a')?.watched).toBe(true);
    expect(ids(data, cache, all)).not.toContain('a');
  });

  it('Y-Y6-02 also applies to Watch later, with its own toggle', () => {
    const { data, cache } = setup();
    data.watchLater = [saved(video('a', STUDY, 20), '2026-12-22T10:00:00Z')];
    data.watched = ['a'];
    expect(ids(data, cache, later)).toEqual(['a']);
    data.settings.hideWatchedIn = [viewKey(later)];
    expect(ids(data, cache, later)).toEqual([]);
  });

  it('Y-Y7-01 hides Shorts from the feed by default and counts them', () => {
    const { data, cache } = setup();
    expect(data.settings.showShorts).toBe(false);
    const result = selectView(data, cache, all);
    expect(result.items.map((v) => v.id)).not.toContain('s');
    expect(result.hiddenShorts).toBe(1);
  });

  it('Y-Y7-01 keeps a Short the user saved visible in Watch later', () => {
    const { data, cache } = setup();
    data.watchLater = [saved(video('s', STUDY, 18, 'Desk tour', true), '2026-12-22T10:00:00Z')];
    expect(selectView(data, cache, later).items).toMatchObject([{ id: 's', isShort: true }]);
  });

  it('Y-Y7-02 shows Shorts, flagged for the badge, when the setting is on', () => {
    const { data, cache } = setup();
    data.settings.showShorts = true;
    const result = selectView(data, cache, study);
    expect(result.items.map((v) => [v.id, v.isShort])).toEqual([
      ['c', false],
      ['a', false],
      ['s', true],
      ['d', false],
    ]);
    expect(result.hiddenShorts).toBe(0);
  });

  it('Y-Y9-01 filters the current view by title or channel name, ignoring case', () => {
    const { data, cache } = setup();
    expect(ids(data, cache, all, 'rAIn')).toEqual(['a']);
    expect(ids(data, cache, all, 'ñandú')).toEqual(['c', 'd']);
    expect(ids(data, cache, study, 'football')).toEqual([]);
  });

  it('Y-Y9-01 ignores surrounding spaces and returns nothing when nothing matches', () => {
    const { data, cache } = setup();
    expect(ids(data, cache, all, '   ')).toEqual(['c', 'b', 'a', 'd']);
    expect(ids(data, cache, all, ' match ')).toEqual(['b']);
    expect(ids(data, cache, all, 'zzz')).toEqual([]);
  });
});

const home = (...categoryIds: string[]): View => ({ kind: 'home', categoryIds });

describe('Home', () => {
  const channels = (data: UserData, view: View) => viewChannels(data, view).map((c) => c.id).sort();

  it('V-R-01 a view covers the channels in any selected category, or all with none', () => {
    const { data } = setup();
    expect(channels(data, home('c-study', 'c-chill'))).toEqual([STUDY, WORLD].sort());
    expect(channels(data, home())).toEqual([STUDY, SPORT, WORLD].sort());
    expect(channels(data, all)).toEqual([STUDY, SPORT, WORLD].sort());
    expect(channels(data, { kind: 'category', id: 'c-chill' })).toEqual([STUDY]);
    expect(channels(data, { kind: 'uncategorised' })).toEqual([SPORT]);
    expect(channels(data, home('gone'))).toEqual([]);
  });

  it('V-H-02 combines categories, each video once, newest first', () => {
    const { data, cache } = setup();
    expect(ids(data, cache, home('c-chill', 'c-study'))).toEqual(['c', 'a', 'd']);
    expect(ids(data, cache, home('c-chill'))).toEqual(['a']);
  });

  it('V-H-02 shows every channel with none selected, and nothing for a category that is gone', () => {
    const { data, cache } = setup();
    expect(ids(data, cache, home())).toEqual(['c', 'b', 'a', 'd']);
    expect(ids(data, cache, home('gone'))).toEqual([]);
  });

  const found = (data: UserData, view: View, search: string) => findChannels(data, view, search).map((c) => c.id);

  it('V-H-03 finds channels by name and videos by title or channel name', () => {
    const { data, cache } = setup();
    expect(found(data, home(), 'CAFE')).toEqual([WORLD]);
    expect(found(data, home(), 'u')).toEqual([WORLD, SPORT, STUDY]);
    expect(ids(data, cache, home(), 'match')).toEqual(['b']);
    expect(ids(data, cache, home(), 'quiet')).toEqual(['a']);
  });

  it('V-H-03 searches only within the selected categories', () => {
    const { data, cache } = setup();
    expect(found(data, home('c-study'), 'football')).toEqual([]);
    expect(ids(data, cache, home('c-study'), 'match')).toEqual([]);
    expect(found(data, home('c-chill'), 'u')).toEqual([STUDY]);
  });

  it('V-H-03 finds no channel for an empty search or one that matches nothing', () => {
    const { data } = setup();
    for (const search of ['', '   ', 'zzz']) expect(found(data, home(), search)).toEqual([]);
  });
});

describe('last updated', () => {
  it('V-R-04 is the oldest load time among the channels of the view', () => {
    const { data, cache } = setup();
    expect(lastUpdated(data, cache, { kind: 'uncategorised' })).toBe('2026-12-22T10:00:00.000Z');
    expect(lastUpdated(data, cache, home())).toBe('2026-12-20T10:00:00.000Z');
  });

  it('V-R-04 leaves out failed channels unless all of them failed', () => {
    const { data, cache } = setup();
    expect(lastUpdated(data, cache, study)).toBe('2026-12-20T10:00:00.000Z');
    const failed = cache.feeds[STUDY];
    if (failed) failed.failed = 'network';
    expect(lastUpdated(data, cache, study)).toBe('2026-12-01T10:00:00.000Z');
  });

  it('V-R-04 is null when nothing was loaded', () => {
    const { data, cache } = setup();
    expect(lastUpdated(data, emptyCache(), all)).toBeNull();
    expect(lastUpdated(data, cache, home('gone'))).toBeNull();
  });
});
