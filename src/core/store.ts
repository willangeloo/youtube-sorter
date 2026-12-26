import { readBackup, readFeedCache, readUserData, writeBackup } from './backup';
import { checkCategoryName, deleteCategory, moveCategory } from './categories';
import { resolveChannel } from './channelResolver';
import type { ViewItem } from './feed';
import { parseFeed, type ParsedFeed } from './feedParser';
import { limitHttp } from './limit';
import {
  COLORS, WATCH_LATER, emptyCache, emptyData, feedUrl, videoUrl, viewKey,
  type CachedFeed, type Category, type Color, type FailReason, type FeedCache, type Layout, type SavedVideo,
  type Settings, type Theme, type UserData, type View,
} from './model';
import type { NameProblem } from './names';
import { checkPlaylistName } from './playlists';
import type { FileName, Ports } from './ports';
import { parseTakeout } from './takeout';

export type Notice =
  /** The file was bad; `copy` is where it was kept, or null if that failed too. */
  | { code: 'badFile'; file: FileName; copy: string | null }
  | { code: 'saveFailed' }
  | { code: 'openFailed' };

export interface State {
  data: UserData;
  cache: FeedCache;
  /** null when nothing is loading. */
  progress: { done: number; total: number } | null;
  notices: Notice[];
}

export interface StoreOptions {
  now?: () => Date;
  newId?: () => string;
}

const MAX_REQUESTS = 6;

/** Owns all state. Every change is saved through StoragePort; the interface only calls these methods. */
export class AppStore {
  state: Readonly<State> = { data: emptyData(), cache: emptyCache(), progress: null, notices: [] };

  private readonly ports: Ports;
  private readonly now: () => Date;
  private readonly newId: () => string;
  private readonly listeners = new Set<() => void>();
  /** Files that must not be written, because a bad one could not be copied aside. */
  private readonly locked = new Set<FileName>();
  private readonly unsaved = new Set<FileName>();
  private saving: Promise<void> | null = null;
  /** Channels whose feed is being loaded, and those already done since loading began. */
  private readonly loading = new Map<string, Promise<void>>();
  private readonly done = new Set<string>();

  constructor(ports: Ports, options: StoreOptions = {}) {
    this.ports = { ...ports, http: limitHttp(ports.http, MAX_REQUESTS) };
    this.now = options.now ?? (() => new Date());
    this.newId = options.newId ?? (() => crypto.randomUUID());
  }

  /** Loads both files. Never rejects. Makes no requests. */
  async init(): Promise<void> {
    const [data, cache] = await Promise.all([
      this.load('data', readUserData, emptyData),
      this.load('cache', readFeedCache, emptyCache),
    ]);
    this.set({ data, cache });
  }

  /** Calls back after every change. Returns the unsubscribe function. */
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  }

  /** Resolves when everything changed so far is saved. */
  async flush(): Promise<void> {
    while (this.saving) await this.saving;
  }

  dismissNotice(notice: Notice): void {
    this.set({ notices: this.state.notices.filter((n) => n !== notice) });
  }

  // Channels

  /** Rejects with ChannelError. `added` is false if the channel was already there. */
  async addChannel(url: string): Promise<{ added: boolean; title: string }> {
    const { id, title, feed } = await resolveChannel(url, this.ports.http);
    const existing = this.state.data.channels.find((c) => c.id === id);
    if (existing) return { added: false, title: existing.title || title };
    this.change({ channels: [...this.state.data.channels, { id, title, categoryIds: [] }] });
    if (feed) {
      this.storeFeed(id, feed);
      if (this.loading.size > 0) this.done.add(id);
    } else await this.loadFeeds([id]);
    return { added: true, title };
  }

  /** Adds the channels, then loads the new ones' feeds in the background. */
  importTakeout(csv: string): { added: number; existing: number } {
    const found = new Map(parseTakeout(csv).map((c) => [c.id, c]));
    const known = new Set(this.state.data.channels.map((c) => c.id));
    const added = [...found.values()].filter((c) => !known.has(c.id));
    if (added.length > 0) {
      this.change({ channels: [...this.state.data.channels, ...added.map((c) => ({ ...c, categoryIds: [] }))] });
      void this.loadFeeds(added.map((c) => c.id));
    }
    return { added: added.length, existing: found.size - added.length };
  }

  removeChannel(id: string): void {
    this.done.delete(id);
    this.change({ channels: this.state.data.channels.filter((c) => c.id !== id) });
    this.changeCache({ feeds: Object.fromEntries(Object.entries(this.state.cache.feeds).filter(([key]) => key !== id)) });
  }

  setChannelCategory(channelId: string, categoryId: string, on: boolean): void {
    if (!this.state.data.categories.some((c) => c.id === categoryId)) return;
    this.change({
      channels: this.state.data.channels.map((c) => {
        if (c.id !== channelId) return c;
        const others = c.categoryIds.filter((id) => id !== categoryId);
        return { ...c, categoryIds: on ? [...others, categoryId] : others };
      }),
    });
  }

  // Categories

  /** Returns the problem, or null if it worked. */
  createCategory(name: string): NameProblem | null {
    const problem = checkCategoryName(this.state.data, name);
    const { categories } = this.state.data;
    const color = COLORS[categories.length % COLORS.length] ?? COLORS[0];
    if (!problem) this.change({ categories: [...categories, { id: this.newId(), name: name.trim(), color, favourite: false }] });
    return problem;
  }

  renameCategory(id: string, name: string): NameProblem | null {
    const problem = checkCategoryName(this.state.data, name, id);
    if (!problem) this.changeCategory(id, { name: name.trim() });
    return problem;
  }

  setFavourite(id: string, on: boolean): void {
    this.changeCategory(id, { favourite: on });
  }

  setCategoryColor(id: string, color: Color): void {
    this.changeCategory(id, { color });
  }

  private changeCategory(id: string, part: Partial<Category>): void {
    this.change({ categories: this.state.data.categories.map((c) => (c.id === id ? { ...c, ...part } : c)) });
  }

  moveCategory(id: string, step: -1 | 1): void {
    this.change(moveCategory(this.state.data, id, step));
  }

  deleteCategory(id: string): void {
    this.change(deleteCategory(this.state.data, id));
  }

  // Feeds

  /**
   * Loads the feeds of these channels, or of all. Channels that are loading, or were already loaded since loading
   * began, are not requested again. Resolves when all are done; never rejects.
   */
  refresh(channelIds = this.state.data.channels.map((c) => c.id)): Promise<void> {
    return this.loadFeeds(channelIds.filter((id) => !this.done.has(id)));
  }

  /** True if a refresh of these channels would ask for nothing, because the running one covers them. */
  covers(channelIds: string[]): boolean {
    return this.loading.size > 0 && channelIds.every((id) => this.loading.has(id) || this.done.has(id));
  }

  private async loadFeeds(ids: string[]): Promise<void> {
    const fresh = new Set(ids.filter((id) => !this.loading.has(id)));
    if (fresh.size > 0) {
      // Before anything is announced, so a listener that refreshes joins this.
      for (const id of fresh) this.loading.set(id, this.loadFeed(id));
      const { done, total } = this.state.progress ?? { done: 0, total: 0 };
      this.set({ progress: { done, total: total + fresh.size } });
    }
    await Promise.all(ids.map((id) => this.loading.get(id)));
  }

  private async loadFeed(id: string): Promise<void> {
    const result = await this.requestFeed(id);
    if (typeof result === 'string') {
      const { videos, updated } = this.state.cache.feeds[id] ?? { videos: [], updated: null };
      this.setFeed(id, { videos, updated, failed: result });
    } else {
      this.storeFeed(id, result);
    }
    this.loading.delete(id);
    this.done.add(id);
    if (this.loading.size === 0) this.done.clear();
    const { done, total } = this.state.progress ?? { done: 0, total: 0 };
    this.set({ progress: this.loading.size === 0 ? null : { done: done + 1, total } });
  }

  private async requestFeed(id: string): Promise<ParsedFeed | FailReason> {
    let answer;
    try {
      answer = await this.ports.http.getText(feedUrl(id));
    } catch {
      return 'network';
    }
    if (answer.status !== 200) return answer.status === 404 ? 'notFound' : 'network';
    try {
      return parseFeed(answer.body, id);
    } catch {
      return 'badFeed';
    }
  }

  private storeFeed(id: string, feed: ParsedFeed): void {
    this.setFeed(id, { videos: feed.videos, failed: null, updated: this.now().toISOString() });
    const channel = this.state.data.channels.find((c) => c.id === id);
    if (channel && feed.title && channel.title !== feed.title) {
      this.change({ channels: this.state.data.channels.map((c) => (c === channel ? { ...c, title: feed.title } : c)) });
    }
  }

  private setFeed(id: string, feed: CachedFeed): void {
    // The channel may have been removed while its feed was loading.
    if (this.state.data.channels.some((c) => c.id === id)) {
      this.changeCache({ feeds: { ...this.state.cache.feeds, [id]: feed } });
    }
  }

  // Videos

  /** Opens the video; also marks it watched if that setting is on. Never rejects: a failure becomes a notice. */
  async openVideo(id: string): Promise<void> {
    const failed = await this.ports.links.open(videoUrl(id)).then(() => false, () => true);
    const others = this.state.notices.filter((n) => n.code !== 'openFailed');
    if (failed || others.length < this.state.notices.length) {
      this.set({ notices: failed ? [...others, { code: 'openFailed' }] : others });
    }
    if (failed) return;
    if (this.state.data.settings.markWatchedOnOpen) this.setWatched(id, true);
  }

  setWatched(videoId: string, watched: boolean): void {
    const others = this.state.data.watched.filter((id) => id !== videoId);
    this.change({ watched: watched ? [...others, videoId] : others });
  }

  // Playlists. The id of Watch later is WATCH_LATER.

  /** Returns the problem, or null if it worked. `first` is put in the new playlist. */
  createPlaylist(name: string, first?: ViewItem): NameProblem | null {
    const problem = checkPlaylistName(this.state.data, name);
    const videos = first ? [this.toSaved(first)] : [];
    if (!problem) this.change({ playlists: [...this.state.data.playlists, { id: this.newId(), name: name.trim(), videos }] });
    return problem;
  }

  renamePlaylist(id: string, name: string): NameProblem | null {
    const problem = checkPlaylistName(this.state.data, name, id);
    if (!problem) {
      this.change({ playlists: this.state.data.playlists.map((p) => (p.id === id ? { ...p, name: name.trim() } : p)) });
    }
    return problem;
  }

  deletePlaylist(id: string): void {
    const { playlists, settings } = this.state.data;
    const key = viewKey({ kind: 'playlist', id });
    this.change({
      playlists: playlists.filter((p) => p.id !== id),
      settings: { ...settings, hideWatchedIn: settings.hideWatchedIn.filter((k) => k !== key) },
    });
  }

  setInPlaylist(id: string, item: ViewItem, on: boolean): void {
    const edit = (videos: SavedVideo[]) => {
      if (videos.some((v) => v.id === item.id) === on) return videos;
      return on ? [this.toSaved(item), ...videos] : videos.filter((v) => v.id !== item.id);
    };
    const { watchLater, playlists } = this.state.data;
    if (id === WATCH_LATER) this.change({ watchLater: edit(watchLater) });
    else this.change({ playlists: playlists.map((p) => (p.id === id ? { ...p, videos: edit(p.videos) } : p)) });
  }

  private toSaved({ id, channelId, title, published, isShort, views, likes, channelTitle, thumbnail }: ViewItem): SavedVideo {
    const addedAt = this.now().toISOString();
    return { id, channelId, title, published, isShort, views, likes, channelTitle, thumbnail, url: videoUrl(id), addedAt };
  }

  // Settings

  setHideWatched(view: View, hide: boolean): void {
    const others = this.state.data.settings.hideWatchedIn.filter((key) => key !== viewKey(view));
    this.changeSettings({ hideWatchedIn: hide ? [...others, viewKey(view)] : others });
  }

  setTheme(theme: Theme): void {
    this.changeSettings({ theme });
  }

  setLayout(layout: Layout): void {
    this.changeSettings({ layout });
  }

  setShowShorts(on: boolean): void {
    this.changeSettings({ showShorts: on });
  }

  setMarkWatchedOnOpen(on: boolean): void {
    this.changeSettings({ markWatchedOnOpen: on });
  }

  // Backup

  /** false if the user cancelled. */
  exportBackup(): Promise<boolean> {
    const now = this.now();
    return this.ports.exports.save(`youtube-sorter-backup-${now.toISOString().slice(0, 10)}.json`, writeBackup(this.state.data, now));
  }

  /** Replaces all data. Throws BackupError and changes nothing if the file is not valid. */
  importBackup(text: string): void {
    const data = readBackup(text);
    const before = new Set(this.state.data.channels.map((c) => c.id));
    const ids = new Set(data.channels.map((c) => c.id));
    this.change(data);
    this.changeCache({ feeds: Object.fromEntries(Object.entries(this.state.cache.feeds).filter(([id]) => ids.has(id))) });
    void this.loadFeeds([...ids].filter((id) => !before.has(id)));
  }

  // State and saving

  private set(part: Partial<State>): void {
    this.state = { ...this.state, ...part };
    for (const listener of this.listeners) listener();
  }

  private change(part: Partial<UserData>): void {
    this.set({ data: { ...this.state.data, ...part } });
    this.save('data');
  }

  private changeSettings(part: Partial<Settings>): void {
    this.change({ settings: { ...this.state.data.settings, ...part } });
  }

  private changeCache(part: Partial<FeedCache>): void {
    this.set({ cache: { ...this.state.cache, ...part } });
    this.save('cache');
  }

  private save(file: FileName): void {
    if (this.locked.has(file)) return;
    this.unsaved.add(file);
    this.saving ??= this.writeUnsaved();
  }

  /** One write at a time. A file that fails stays unsaved and is tried again at the next change after this. */
  private async writeUnsaved(): Promise<void> {
    await Promise.resolve();
    const failed = new Set<FileName>();
    for (;;) {
      const file = [...this.unsaved].find((f) => !failed.has(f));
      if (!file) break;
      this.unsaved.delete(file);
      try {
        await this.ports.storage.write(file, JSON.stringify(this.state[file]));
      } catch {
        failed.add(file);
      }
    }
    for (const file of failed) this.unsaved.add(file);
    // No await between leaving the loop and this line, so no change can slip in between.
    this.saving = null;

    const told = this.state.notices.some((n) => n.code === 'saveFailed');
    if (failed.size > 0 && !told) this.set({ notices: [...this.state.notices, { code: 'saveFailed' }] });
    if (failed.size === 0 && told) this.set({ notices: this.state.notices.filter((n) => n.code !== 'saveFailed') });
  }

  private async load<T>(file: FileName, parse: (text: string) => T, empty: () => T): Promise<T> {
    try {
      const text = await this.ports.storage.read(file);
      return text === null ? empty() : parse(text);
    } catch {
      let copy: string | null = null;
      try {
        copy = await this.ports.storage.keepBadCopy(file);
      } catch {
        if (file === 'data') this.locked.add(file);
      }
      this.set({ notices: [...this.state.notices, { code: 'badFile', file, copy }] });
      return empty();
    }
  }
}
