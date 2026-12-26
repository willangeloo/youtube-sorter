import { thumbnailUrl, viewKey, WATCH_LATER, type Channel, type FeedCache, type UserData, type Video, type View } from './model';
import { playlistVideos } from './playlists';

export interface ViewItem extends Video {
  channelTitle: string;
  thumbnail: string;
  watched: boolean;
}

export interface ViewResult {
  items: ViewItem[];
  /** Left out because they are watched and the view hides watched videos. */
  hiddenWatched: number;
  /** Left out because they are Shorts. */
  hiddenShorts: number;
}

export function hidesWatched(data: UserData, view: View): boolean {
  return data.settings.hideWatchedIn.includes(viewKey(view));
}

/** Lower case without accents, so "cafe" finds "Café". */
export function searchable(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

/** The channels whose videos a view shows. None for playlists. */
export function viewChannels(data: UserData, view: View): Channel[] {
  switch (view.kind) {
    case 'all':
      return data.channels;
    case 'home':
      return view.categoryIds.length === 0
        ? data.channels
        : data.channels.filter((c) => c.categoryIds.some((id) => view.categoryIds.includes(id)));
    case 'uncategorised':
      return data.channels.filter((c) => c.categoryIds.length === 0);
    case 'category':
      return data.channels.filter((c) => c.categoryIds.includes(view.id));
    default:
      return [];
  }
}

/** The view's channels whose name contains the search, by name. None without a search. */
export function findChannels(data: UserData, view: View, search: string): Channel[] {
  const wanted = searchable(search.trim());
  if (!wanted) return [];
  return viewChannels(data, view)
    .filter((c) => searchable(c.title).includes(wanted))
    .sort((a, b) => a.title.localeCompare(b.title));
}

/**
 * How old the view's feeds are: the oldest load among its channels. Failed ones have their own warning, so
 * they count only if nothing else is there.
 */
export function lastUpdated(data: UserData, cache: FeedCache, view: View): string | null {
  const feeds = viewChannels(data, view).flatMap((c) => cache.feeds[c.id] ?? []);
  const good = feeds.filter((f) => !f.failed);
  const times = (good.length > 0 ? good : feeds).flatMap((f) => f.updated ?? []);
  return times.sort((a, b) => Date.parse(a) - Date.parse(b))[0] ?? null;
}

/** The videos of a view, each once, newest first (playlists: last added first). */
export function selectView(data: UserData, cache: FeedCache, view: View, search = ''): ViewResult {
  const isPlaylist = view.kind === 'watchLater' || view.kind === 'playlist';
  const candidates = isPlaylist
    ? savedVideos(data, cache, view.kind === 'playlist' ? view.id : WATCH_LATER)
    : feedVideos(data, cache, view);
  const watched = new Set(data.watched);
  const hideWatched = hidesWatched(data, view);
  const hideShorts = !isPlaylist && !data.settings.showShorts;
  const wanted = searchable(search.trim());

  const result: ViewResult = { items: [], hiddenWatched: 0, hiddenShorts: 0 };
  for (const video of candidates) {
    if (wanted && !searchable(video.title).includes(wanted) && !searchable(video.channelTitle).includes(wanted)) continue;
    if (hideShorts && video.isShort) result.hiddenShorts++;
    else if (hideWatched && watched.has(video.id)) result.hiddenWatched++;
    else result.items.push({ ...video, watched: watched.has(video.id) });
  }
  return result;
}

type Candidate = Omit<ViewItem, 'watched'>;

function savedVideos(data: UserData, cache: FeedCache, id: string): Candidate[] {
  return playlistVideos(data, id)
    .toSorted((a, b) => Date.parse(b.addedAt) - Date.parse(a.addedAt))
    .map(({ id, channelId, title, published, isShort, channelTitle, thumbnail, ...saved }) => {
      // The feed has newer numbers while the video is still in it.
      const { views, likes } = cache.feeds[channelId]?.videos.find((v) => v.id === id) ?? saved;
      return { id, channelId, title, published, isShort, channelTitle, thumbnail, views, likes };
    });
}

function feedVideos(data: UserData, cache: FeedCache, view: View): Candidate[] {
  const videos = new Map<string, Candidate>();
  for (const channel of viewChannels(data, view)) {
    for (const video of cache.feeds[channel.id]?.videos ?? []) {
      if (!videos.has(video.id)) {
        videos.set(video.id, { ...video, channelTitle: channel.title, thumbnail: thumbnailUrl(video.id) });
      }
    }
  }
  return [...videos.values()].sort((a, b) => Date.parse(b.published) - Date.parse(a.published));
}
