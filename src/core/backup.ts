import { checkCategoryName } from './categories';
import {
  CHANNEL_ID, FORMAT_VERSION, VIDEO_ID, emptyData, thumbnailUrl, videoUrl,
  type CachedFeed, type FailReason, type FeedCache, type UserData, type Video,
} from './model';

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
  const file = parseObject(text);
  checkVersion(file);
  const feeds: Record<string, CachedFeed> = {};
  for (const [id, value] of Object.entries(object(file['feeds']))) {
    const feed = object(value);
    const failed = feed['failed'];
    if (failed !== null && !['notFound', 'network', 'badFeed'].includes(string(failed))) throw new BackupError('invalid');
    feeds[matching(id, CHANNEL_ID)] = { videos: list(feed['videos']).map(toVideo), failed: failed as FailReason | null };
  }
  return { formatVersion: FORMAT_VERSION, lastUpdated: file['lastUpdated'] === null ? null : date(file['lastUpdated']), feeds };
}

type Json = Record<string, unknown>;

function toUserData(file: Json): UserData {
  checkVersion(file);
  const data = emptyData();

  for (const value of list(file['categories'])) {
    const { id, name } = object(value);
    if (data.categories.some((c) => c.id === id) || checkCategoryName(data, string(name))) throw new BackupError('invalid');
    data.categories.push({ id: string(id), name: string(name).trim() });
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

  const saved = new Map<string, UserData['watchLater'][number]>();
  for (const value of list(file['watchLater'])) {
    const item = object(value);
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
  data.watchLater = [...saved.values()];

  data.watched = [...new Set(list(file['watched']).map((id) => matching(id, VIDEO_ID)))];

  const settings = object(file['settings']);
  data.settings = {
    showShorts: boolean(settings['showShorts']),
    markWatchedOnOpen: boolean(settings['markWatchedOnOpen']),
    showWatchedIn: list(settings['showWatchedIn']).map(string),
  };
  return data;
}

function toVideo(value: unknown): Video {
  const video = object(value);
  return {
    id: matching(video['id'], VIDEO_ID),
    channelId: matching(video['channelId'], CHANNEL_ID),
    title: string(video['title']),
    published: date(video['published']),
    isShort: boolean(video['isShort']),
  };
}

function parseObject(text: string): Json {
  try {
    return object(JSON.parse(text.replace(/^\uFEFF/, '')));
  } catch {
    throw new BackupError('invalid');
  }
}

function checkVersion(file: Json): void {
  if (typeof file['formatVersion'] !== 'number') throw new BackupError('invalid');
  if (file['formatVersion'] !== FORMAT_VERSION) throw new BackupError('version');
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
