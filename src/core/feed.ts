import { thumbnailUrl, viewKey, type FeedCache, type UserData, type Video, type View } from './model';

export interface ViewItem extends Video {
  channelTitle: string;
  thumbnail: string;
  watched: boolean;
  inWatchLater: boolean;
}

export interface ViewResult {
  items: ViewItem[];
  /** Left out because they are watched and the view hides watched videos. */
  hiddenWatched: number;
  /** Left out because they are Shorts. */
  hiddenShorts: number;
}

export function hidesWatched(data: UserData, view: View): boolean {
  return !data.settings.showWatchedIn.includes(viewKey(view));
}

/** Lower case without accents, so "cafe" finds "Café". */
export function searchable(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

/** The videos of a view, each once, newest first (Watch later: last added first). */
export function selectView(data: UserData, cache: FeedCache, view: View, search = ''): ViewResult {
  const candidates = view.kind === 'watchLater' ? savedVideos(data) : feedVideos(data, cache, view);
  const watched = new Set(data.watched);
  const saved = new Set(data.watchLater.map((v) => v.id));
  const hideWatched = hidesWatched(data, view);
  const hideShorts = view.kind !== 'watchLater' && !data.settings.showShorts;
  const wanted = searchable(search.trim());

  const result: ViewResult = { items: [], hiddenWatched: 0, hiddenShorts: 0 };
  for (const video of candidates) {
    if (wanted && !searchable(video.title).includes(wanted) && !searchable(video.channelTitle).includes(wanted)) continue;
    if (hideShorts && video.isShort) result.hiddenShorts++;
    else if (hideWatched && watched.has(video.id)) result.hiddenWatched++;
    else result.items.push({ ...video, watched: watched.has(video.id), inWatchLater: saved.has(video.id) });
  }
  return result;
}

type Candidate = Omit<ViewItem, 'watched' | 'inWatchLater'>;

function savedVideos(data: UserData): Candidate[] {
  return data.watchLater
    .toSorted((a, b) => Date.parse(b.addedAt) - Date.parse(a.addedAt))
    .map(({ id, channelId, title, published, isShort, channelTitle, thumbnail }) => ({
      id, channelId, title, published, isShort, channelTitle, thumbnail,
    }));
}

function feedVideos(data: UserData, cache: FeedCache, view: View): Candidate[] {
  const videos = new Map<string, Candidate>();
  for (const channel of data.channels) {
    if (view.kind === 'category' && !channel.categoryIds.includes(view.id)) continue;
    if (view.kind === 'uncategorised' && channel.categoryIds.length > 0) continue;
    for (const video of cache.feeds[channel.id]?.videos ?? []) {
      if (!videos.has(video.id)) {
        videos.set(video.id, { ...video, channelTitle: channel.title, thumbnail: thumbnailUrl(video.id) });
      }
    }
  }
  return [...videos.values()].sort((a, b) => Date.parse(b.published) - Date.parse(a.published));
}
