import { checkCategoryName } from './categories';
import {
  CHANNEL_ID, COLORS, FORMAT_VERSION, LAYOUTS, THEMES, VIDEO_ID, WATCH_LATER, emptyData, thumbnailUrl, videoUrl,
  type CachedFeed, type FailReason, type FeedCache, type SavedVideo, type UserData, type Video,
} from './model';
import { checkPlaylistName } from './playlists';

export class BackupError extends Error {
  constructor(readonly code: 'invalid' | 'version') {
    super(code);
  }
}

/** Backup file: the user data plus `app: "youtube-sorter"` and `exportedAt`. */
export function writeBackup(data: UserData, now: Date): string {
  return JSON.stringify({ app: 'youtube-sorter', exportedAt: now.toISOString(), ...data }, null, 2);
}

/** Throws BackupError. */
export function readBackup(text: string): UserData {
  const file = parseObject(text);
  if (file['app'] !== 'youtube-sorter') throw new BackupError('invalid');
  return toUserData(file);
}

/** Reads data.json. Throws BackupError. */
export function readUserData(text: string): UserData {
  return toUserData(parseObject(text));
}

/** Reads cache.json. Throws BackupError. */
export function readFeedCache(text: string): FeedCache {
  const file = upgradeCache(parseObject(text));
  const feeds: Record<string, CachedFeed> = {};
  for (const [id, value] of Object.entries(object(file['feeds']))) {
    const feed = object(value);
    const failed = feed['failed'];
    if (failed !== null && !['notFound', 'network', 'badFeed'].includes(string(failed))) throw new BackupError('invalid');
    feeds[matching(id, CHANNEL_ID)] = { videos: list(feed['videos']).map(toVideo), failed: failed as FailReason | null, updated: orNull(feed['updated'], date) };
  }
  return { formatVersion: FORMAT_VERSION, feeds };
}

type Json = Record<string, unknown>;

/** Files of version 1 (app 1.0.0) are turned into version 2. Other versions are refused. */
function upgradeCache(file: Json): Json {
  if (version(file) === FORMAT_VERSION) return file;
  const feeds = Object.entries(object(file['feeds'])).map(([id, value]) => {
    const feed = object(value);
    return [id, { ...feed, videos: list(feed['videos']).map(withoutNumbers), updated: feed['failed'] === null ? file['lastUpdated'] : null }];
  });
  return { ...file, feeds: Object.fromEntries(feeds) as Json };
}

function upgradeData(file: Json): Json {
  if (version(file) === FORMAT_VERSION) return file;
  return {
    ...file,
    categories: list(file['categories']).map((c, i) => ({ ...object(c), color: COLORS[i % COLORS.length], favourite: false })),
    watchLater: list(file['watchLater']).map(withoutNumbers),
    playlists: [],
    // Its "Hide watched" was on by default; now it is off until the user turns it on.
    settings: { ...object(file['settings']), hideWatchedIn: [], theme: 'system', layout: 'cards' },
  };
}

const withoutNumbers = (video: unknown) => ({ ...object(video), views: null, likes: null });

function toUserData(old: Json): UserData {
  const file = upgradeData(old);
  const data = emptyData();

  for (const value of list(file['categories'])) {
    const { id, name, color, favourite } = object(value);
    if (data.categories.some((c) => c.id === id) || checkCategoryName(data, string(name))) throw new BackupError('invalid');
    data.categories.push({ id: string(id), name: string(name).trim(), color: oneOf(color, COLORS), favourite: boolean(favourite) });
  }

  const known = new Set(data.categories.map((c) => c.id));
  const channels = new Map<string, UserData['channels'][number]>();
  for (const value of list(file['channels'])) {
    const { id: rawId, title, categoryIds } = object(value);
    const id = matching(rawId, CHANNEL_ID);
    const own = list(categoryIds).map(string).filter((c) => known.has(c));
    const before = channels.get(id);
    channels.set(id, {
      id,
      title: before?.title || string(title),
      categoryIds: [...new Set([...(before?.categoryIds ?? []), ...own])],
    });
  }
  data.channels = [...channels.values()];

  data.watchLater = toSavedVideos(file['watchLater']);
  for (const value of list(file['playlists'])) {
    const { id, name, videos } = object(value);
    const clash = id === WATCH_LATER || data.playlists.some((p) => p.id === id);
    if (clash || checkPlaylistName(data, string(name))) throw new BackupError('invalid');
    data.playlists.push({ id: string(id), name: string(name).trim(), videos: toSavedVideos(videos) });
  }

  data.watched = [...new Set(list(file['watched']).map((id) => matching(id, VIDEO_ID)))];

  const settings = object(file['settings']);
  data.settings = {
    showShorts: boolean(settings['showShorts']),
    markWatchedOnOpen: boolean(settings['markWatchedOnOpen']),
    hideWatchedIn: list(settings['hideWatchedIn']).map(string),
    theme: oneOf(settings['theme'], THEMES),
    layout: oneOf(settings['layout'], LAYOUTS),
  };
  return data;
}

function toSavedVideos(value: unknown): SavedVideo[] {
  const saved = new Map<string, SavedVideo>();
  for (const entry of list(value)) {
    const item = object(entry);
    const video = toVideo(item);
    if (saved.has(video.id)) continue;
    saved.set(video.id, {
      ...video,
      channelTitle: string(item['channelTitle']),
      // Rebuilt, so a file cannot make the app load or open anything outside YouTube.
      thumbnail: thumbnailUrl(video.id),
      url: videoUrl(video.id),
      addedAt: date(item['addedAt']),
    });
  }
  return [...saved.values()];
}

function toVideo(value: unknown): Video {
  const video = object(value);
  return {
    id: matching(video['id'], VIDEO_ID),
    channelId: matching(video['channelId'], CHANNEL_ID),
    title: string(video['title']),
    published: date(video['published']),
    isShort: boolean(video['isShort']),
    views: orNull(video['views'], count),
    likes: orNull(video['likes'], count),
  };
}

function parseObject(text: string): Json {
  try {
    return object(JSON.parse(text.replace(/^\uFEFF/, '')));
  } catch {
    throw new BackupError('invalid');
  }
}

function version(file: Json): number {
  const found = file['formatVersion'];
  if (typeof found !== 'number') throw new BackupError('invalid');
  if (found !== 1 && found !== FORMAT_VERSION) throw new BackupError('version');
  return found;
}

function orNull<T>(value: unknown, read: (value: unknown) => T): T | null {
  return value === null ? null : read(value);
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T {
  const found = allowed.find((one) => one === value);
  if (!found) throw new BackupError('invalid');
  return found;
}

function count(value: unknown): number {
  if (!Number.isSafeInteger(value) || (value as number) < 0) throw new BackupError('invalid');
  return value as number;
}

function object(value: unknown): Json {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new BackupError('invalid');
  return value as Json;
}

function list(value: unknown): unknown[] {
  if (!Array.isArray(value)) throw new BackupError('invalid');
  return value;
}

function string(value: unknown): string {
  if (typeof value !== 'string') throw new BackupError('invalid');
  return value;
}

function boolean(value: unknown): boolean {
  if (typeof value !== 'boolean') throw new BackupError('invalid');
  return value;
}

function matching(value: unknown, pattern: RegExp): string {
  if (!pattern.test(string(value))) throw new BackupError('invalid');
  return value as string;
}

function date(value: unknown): string {
  if (Number.isNaN(Date.parse(string(value)))) throw new BackupError('invalid');
  return value as string;
}
