// Data types shared by the whole app. Nothing in src/core may import desktop or interface code.

/** 1 was app version 1.0.0; backup.ts still reads it. */
export const FORMAT_VERSION = 2;

export interface Channel {
  id: string;
  /** Empty until the first feed loads, if the source gave no title. */
  title: string;
  categoryIds: string[];
}

/** The colours a category can have. Their values are in style.css. */
export const COLORS = ['teal', 'blue', 'purple', 'pink', 'red', 'orange', 'green', 'brown', 'grey'] as const;
export type Color = (typeof COLORS)[number];

export interface Category {
  id: string;
  name: string;
  color: Color;
  /** Shown as a button on Home. */
  favourite: boolean;
}

export interface Video {
  id: string;
  channelId: string;
  title: string;
  /** ISO 8601 */
  published: string;
  isShort: boolean;
  /** null when YouTube did not give the number. */
  views: number | null;
  likes: number | null;
}

/** A video in Watch later or a playlist: a full copy, so it survives without its channel or feed. */
export interface SavedVideo extends Video {
  channelTitle: string;
  thumbnail: string;
  url: string;
  /** ISO 8601 */
  addedAt: string;
}

/** The id of the built-in playlist, which is kept in `UserData.watchLater`. */
export const WATCH_LATER = 'watchLater';

export interface Playlist {
  id: string;
  name: string;
  videos: SavedVideo[];
}

export const THEMES = ['system', 'light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];
export const LAYOUTS = ['cards', 'list'] as const;
export type Layout = (typeof LAYOUTS)[number];

export interface Settings {
  showShorts: boolean;
  markWatchedOnOpen: boolean;
  /** Keys (see viewKey) of the views where "Hide watched" is turned on. */
  hideWatchedIn: string[];
  theme: Theme;
  layout: Layout;
}

export interface UserData {
  formatVersion: typeof FORMAT_VERSION;
  channels: Channel[];
  /** In display order. */
  categories: Category[];
  watchLater: SavedVideo[];
  /** In the order they were made. */
  playlists: Playlist[];
  /** Video ids. */
  watched: string[];
  settings: Settings;
}

export type FailReason = 'notFound' | 'network' | 'badFeed';

export interface CachedFeed {
  videos: Video[];
  /** Why the last attempt failed, or null if it worked. */
  failed: FailReason | null;
  /** ISO 8601 time the videos were loaded, or null if they never were. */
  updated: string | null;
}

export interface FeedCache {
  formatVersion: typeof FORMAT_VERSION;
  feeds: Record<string, CachedFeed>;
}

export type View =
  /** Videos of channels in any of these categories; none means every channel. */
  | { kind: 'home'; categoryIds: string[] }
  | { kind: 'all' }
  | { kind: 'uncategorised' }
  | { kind: 'watchLater' }
  | { kind: 'category'; id: string }
  | { kind: 'playlist'; id: string };

export function viewKey(view: View): string {
  return 'id' in view ? `${view.kind}:${view.id}` : view.kind;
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
    playlists: [],
    watched: [],
    settings: { showShorts: false, markWatchedOnOpen: false, hideWatchedIn: [], theme: 'system', layout: 'cards' },
  };
}

export function emptyCache(): FeedCache {
  return { formatVersion: FORMAT_VERSION, feeds: {} };
}
