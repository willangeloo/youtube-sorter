import { readBackup, readFeedCache, readUserData, writeBackup } from './backup';
import { checkCategoryName, deleteCategory, moveCategory, type NameProblem } from './categories';
import { resolveChannel } from './channelResolver';
import type { ViewItem } from './feed';
import { parseFeed, type ParsedFeed } from './feedParser';
import { limitHttp } from './limit';
import {
  emptyCache, emptyData, feedUrl, videoUrl, viewKey,
  type CachedFeed, type FailReason, type FeedCache, type Settings, type UserData, type View,
} from './model';
import type { FileName, Ports } from './ports';
import { parseTakeout } from './takeout';

export type Notice =
  /** The file was bad; `copy` is where it was kept, or null if that failed too. */
  | { code: 'badFile'; file: FileName; copy: string | null }
  | { code: 'saveFailed' };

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
  private refreshing: Promise<void> | null = null;
  /** Channels whose feed is being loaded. */
  private readonly loading = new Map<string, Promise<boolean>>();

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
      if (!this.state.cache.lastUpdated) this.changeCache({ lastUpdated: this.now().toISOString() });
    } else {
      await this.loadFeeds([id]);
    }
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
    if (!problem) this.change({ categories: [...this.state.data.categories, { id: this.newId(), name: name.trim() }] });
    return problem;
  }

  renameCategory(id: string, name: string): NameProblem | null {
    const problem = checkCategoryName(this.state.data, name, id);
    if (!problem) {
      this.change({ categories: this.state.data.categories.map((c) => (c.id === id ? { ...c, name: name.trim() } : c)) });
    }
    return problem;
  }

  moveCategory(id: string, step: -1 | 1): void {
    this.change(moveCategory(this.state.data, id, step));
  }

  deleteCategory(id: string): void {
    this.change(deleteCategory(this.state.data, id));
  }

  // Feeds

  /** Loads every channel's feed, or joins the refresh that is running. Resolves when all are done; never rejects. */
  refresh(): Promise<void> {
    // Set before anything is announced, so a listener that refreshes joins this one.
    this.refreshing ??= Promise.resolve()
      .then(() => this.refreshAll())
      .finally(() => (this.refreshing = null));
    return this.refreshing;
  }

  private async refreshAll(): Promise<void> {
    const loaded = await this.loadFeeds(this.state.data.channels.map((c) => c.id));
    if (loaded) this.changeCache({ lastUpdated: this.now().toISOString() });
  }

  /** Resolves to true if at least one feed loaded. Channels already loading are not requested again. */
  private async loadFeeds(ids: string[]): Promise<boolean> {
    const fresh = ids.filter((id) => !this.loading.has(id));
    if (fresh.length > 0) {
      const { done, total } = this.state.progress ?? { done: 0, total: 0 };
      this.set({ progress: { done, total: total + fresh.length } });
    }
    for (const id of fresh) this.loading.set(id, this.loadFeed(id));
    const results = await Promise.all(ids.map((id) => this.loading.get(id)));
    const any = results.includes(true);
    if (any && !this.state.cache.lastUpdated) this.changeCache({ lastUpdated: this.now().toISOString() });
    return any;
  }

  private async loadFeed(id: string): Promise<boolean> {
    const result = await this.requestFeed(id);
    this.loading.delete(id);
    if (typeof result === 'string') {
      const videos = this.state.cache.feeds[id]?.videos ?? [];
      this.setFeed(id, { videos, failed: result });
    } else {
      this.storeFeed(id, result);
    }
    const { done, total } = this.state.progress ?? { done: 0, total: 0 };
    this.set({ progress: this.loading.size === 0 ? null : { done: done + 1, total } });
    return typeof result !== 'string';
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
    this.setFeed(id, { videos: feed.videos, failed: null });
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

  /** Opens the video; also marks it watched if that setting is on. */
  async openVideo(id: string): Promise<void> {
    await this.ports.links.open(videoUrl(id));
    if (this.state.data.settings.markWatchedOnOpen) this.setWatched(id, true);
  }

  toggleWatchLater(item: ViewItem): void {
    const { watchLater } = this.state.data;
    const others = watchLater.filter((v) => v.id !== item.id);
    if (others.length < watchLater.length) {
      this.change({ watchLater: others });
      return;
    }
    const { id, channelId, title, published, isShort, channelTitle, thumbnail } = item;
    const addedAt = this.now().toISOString();
    this.change({
      watchLater: [{ id, channelId, title, published, isShort, channelTitle, thumbnail, url: videoUrl(id), addedAt }, ...others],
    });
  }

  setWatched(videoId: string, watched: boolean): void {
    const others = this.state.data.watched.filter((id) => id !== videoId);
    this.change({ watched: watched ? [...others, videoId] : others });
  }

  // Settings

  setHideWatched(view: View, hide: boolean): void {
    const others = this.state.data.settings.showWatchedIn.filter((key) => key !== viewKey(view));
    this.changeSettings({ showWatchedIn: hide ? others : [...others, viewKey(view)] });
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
