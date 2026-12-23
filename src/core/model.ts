// Data types shared by the whole app. Nothing in src/core may import desktop or interface code.

export const FORMAT_VERSION = 1;

export interface Channel {
  id: string;
  /** Empty until the first feed loads, if the source gave no title. */
  title: string;
  categoryIds: string[];
}

export interface Category {
  id: string;
  name: string;
}

export interface Video {
  id: string;
  channelId: string;
  title: string;
  /** ISO 8601 */
  published: string;
  isShort: boolean;
}

/** A Watch later entry: a full copy, so it survives without its channel or feed. */
export interface SavedVideo extends Video {
  channelTitle: string;
  thumbnail: string;
  url: string;
  /** ISO 8601 */
  addedAt: string;
}

export interface Settings {
  showShorts: boolean;
  markWatchedOnOpen: boolean;
  /** Keys (see viewKey) of the views where "Hide watched" is turned off. */
  showWatchedIn: string[];
}

export interface UserData {
  formatVersion: typeof FORMAT_VERSION;
  channels: Channel[];
  /** In display order. */
  categories: Category[];
  watchLater: SavedVideo[];
  /** Video ids. */
  watched: string[];
  settings: Settings;
}

export type FailReason = 'notFound' | 'network' | 'badFeed';

export interface CachedFeed {
  videos: Video[];
  /** Why the last attempt failed, or null if it worked. */
  failed: FailReason | null;
}

export interface FeedCache {
  formatVersion: typeof FORMAT_VERSION;
  /** ISO 8601 time of the last refresh that loaded anything. */
  lastUpdated: string | null;
  feeds: Record<string, CachedFeed>;
}

export type View =
  | { kind: 'all' }
  | { kind: 'uncategorised' }
  | { kind: 'watchLater' }
  | { kind: 'category'; id: string };

export function viewKey(view: View): string {
  return view.kind === 'category' ? `category:${view.id}` : view.kind;
}

export const CHANNEL_ID = /^UC[\w-]{22}$/;
export const VIDEO_ID = /^[\w-]{11}$/;

export function videoUrl(id: string): string {
  return `https://www.youtube.com/watch?v=${id}`;
}

export function thumbnailUrl(id: string): string {
  return `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
}

export function feedUrl(channelId: string): string {
  return `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`;
}

export function emptyData(): UserData {
  return {
    formatVersion: FORMAT_VERSION,
    channels: [],
    categories: [],
    watchLater: [],
    watched: [],
    settings: { showShorts: false, markWatchedOnOpen: false, showWatchedIn: [] },
  };
}

export function emptyCache(): FeedCache {
  return { formatVersion: FORMAT_VERSION, lastUpdated: null, feeds: {} };
}
