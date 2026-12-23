import { describe, expect, it } from 'vitest';
import { hidesWatched, selectView } from '../../src/core/feed';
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
      { id: 'c-study', name: 'Study' },
      { id: 'c-chill', name: 'Chill' },
    ],
    channels: [
      { id: STUDY, title: 'Quiet Study Room', categoryIds: ['c-study', 'c-chill'] },
      { id: SPORT, title: 'Harbour Football', categoryIds: [] },
      { id: WORLD, title: 'Café Ñandú ☕', categoryIds: ['c-study'] },
    ],
  };
  const cache = emptyCache();
  cache.feeds = {
    [STUDY]: { videos: [video('a', STUDY, 20, 'Rain'), video('s', STUDY, 18, 'Desk tour', true)], failed: null },
    [SPORT]: { videos: [video('b', SPORT, 21, 'Match')], failed: null },
    [WORLD]: { videos: [video('d', WORLD, 10, 'Müsli'), video('c', WORLD, 22, 'Pão')], failed: 'network' },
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
      inWatchLater: false,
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
    expect(selectView(data, cache, later).items[0]).toMatchObject({ channelTitle: 'Gone Channel', inWatchLater: true });
  });

  it('Y-Y5-03 is empty when nothing was saved, whatever the feeds hold', () => {
    const { data, cache } = setup();
    expect(ids(data, cache, later)).toEqual([]);
  });

  it('Y-Y6-02 hides watched videos by default and counts them', () => {
    const { data, cache } = setup();
    data.watched = ['a', 'c'];
    for (const view of [all, study, later]) expect(hidesWatched(data, view)).toBe(true);
    const result = selectView(data, cache, study);
    expect(result.items.map((v) => v.id)).toEqual(['d']);
    expect(result.hiddenWatched).toBe(2);
  });

  it('Y-Y6-02 can be turned off for one view only', () => {
    const { data, cache } = setup();
    data.watched = ['a'];
    data.settings.showWatchedIn = [viewKey(study)];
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
    expect(ids(data, cache, later)).toEqual([]);
    data.settings.showWatchedIn = [viewKey(later)];
    expect(ids(data, cache, later)).toEqual(['a']);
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
