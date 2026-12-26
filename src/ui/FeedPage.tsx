import { useRef, useState } from 'preact/hooks';
import { findChannels, hidesWatched, lastUpdated, selectView, viewChannels, type ViewItem } from '../core/feed';
import { LAYOUTS, WATCH_LATER, type View } from '../core/model';
import { playlistVideos } from '../core/playlists';
import { shortCount } from '../core/shortCount';
import type { AppStore } from '../core/store';
import { timeAgo } from '../core/timeAgo';
import { t } from '../strings';
import { focusRow, useNow, useStore } from './hooks';
import { VideoMenu } from './VideoMenu';

const PAGE_SIZE = 60;

interface Props {
  store: AppStore;
  view: View;
  onHomeCategories: (ids: string[]) => void;
  goToChannels: () => void;
  showChannel: (name: string) => void;
  focusHeading: () => void;
}

export function FeedPage({ store, view, onHomeCategories, goToChannels, showChannel, focusHeading }: Props) {
  const { data, cache, progress } = useStore(store);
  const now = useNow();
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [openFailed, setOpenFailed] = useState(false);
  const [menu, setMenu] = useState<{ item: ViewItem; index: number; anchor: HTMLElement } | null>(null);
  const list = useRef<HTMLUListElement>(null);

  const isFeed = view.kind !== 'watchLater' && view.kind !== 'playlist';
  const { items, hiddenWatched, hiddenShorts } = selectView(data, cache, view, search);
  const channels = viewChannels(data, view);
  const found = view.kind === 'home' ? findChannels(data, view, search) : [];
  const updated = lastUpdated(data, cache, view);
  const searchLabel = view.kind === 'home' ? t.feed.searchHome : t.feed.search;
  const hidden = t.feed.hidden(hiddenWatched, hiddenShorts);

  const open = (item: ViewItem) => {
    setOpenFailed(false);
    return store.openVideo(item.id).catch(() => setOpenFailed(true));
  };

  /** Runs a change that may take the item out of the list, and keeps keyboard focus near it. */
  const change = (index: number, control: string, run: () => void | Promise<void>) => {
    const before = items.length;
    void Promise.resolve(run()).then(() => setTimeout(() => {
      const after = selectView(store.state.data, store.state.cache, view, search).items.length;
      if (after === before) return;
      focusRow(list.current, index, control, focusHeading);
    }));
  };

  const closeMenu = () => {
    if (!menu) return;
    setMenu(null);
    const place = selectView(data, cache, view, search).items.findIndex((v) => v.id === menu.item.id);
    setTimeout(() => focusRow(list.current, place < 0 ? menu.index : place, '.dots', focusHeading));
  };

  return (
    <>
      <div class="toolbar">
        <input
          type="search"
          aria-label={searchLabel}
          placeholder={searchLabel}
          value={search}
          onInput={(e) => {
            setSearch(e.currentTarget.value);
            setLimit(PAGE_SIZE);
          }}
        />
        <div class="switch end" role="group" aria-label={t.feed.layout}>
          {LAYOUTS.map((layout) => (
            <button type="button" key={layout} aria-pressed={data.settings.layout === layout} onClick={() => store.setLayout(layout)}>
              {layout === 'cards' ? t.feed.cards : t.feed.rows}
            </button>
          ))}
        </div>
        <label class="check">
          <input
            type="checkbox"
            checked={hidesWatched(data, view)}
            onChange={(e) => store.setHideWatched(view, e.currentTarget.checked)}
          />
          {t.feed.hideWatched}
        </label>
        {isFeed && (
          <button type="button" class="primary" disabled={channels.length === 0} aria-disabled={progress !== null} onClick={() => void store.refresh(channels.map((c) => c.id))}>
            {t.feed.refresh}
          </button>
        )}
      </div>
      {view.kind === 'home' && (
        <div class="favourites" role="group" aria-label={t.feed.favourites}>
          {data.categories.filter((c) => c.favourite).map((c) => {
            const on = view.categoryIds.includes(c.id);
            return (
              <button
                type="button"
                key={c.id}
                data-color={c.color}
                aria-pressed={on}
                dir="auto"
                onClick={() => {
                  onHomeCategories(on ? view.categoryIds.filter((id) => id !== c.id) : [...view.categoryIds, c.id]);
                  setLimit(PAGE_SIZE);
                }}
              >
                {c.name}
              </button>
            );
          })}
          {!data.categories.some((c) => c.favourite) && data.channels.length > 0 && <p class="muted">{t.feed.noFavourites}</p>}
        </div>
      )}
      {isFeed && (
        <div class="state">
          {progress ? (
            <Progress {...progress} />
          ) : (
            <span>{updated ? t.feed.lastUpdated(timeAgo(updated, now, t.locale)) : t.feed.neverUpdated}</span>
          )}
          {hidden && <span>{hidden}</span>}
        </div>
      )}
      {!isFeed && hidden && <div class="state"><span>{hidden}</span></div>}
      {openFailed && <div class="notice" role="alert"><p>{t.feed.openFailed}</p></div>}

      {found.length > 0 && (
        <ul class="found" aria-label={t.feed.foundChannels}>
          {found.map((c) => (
            <li key={c.id}><button type="button" dir="auto" onClick={() => showChannel(c.title)}>{c.title}</button></li>
          ))}
        </ul>
      )}
      {items.length === 0 ? (
        <div class="empty">
          {isFeed && data.channels.length === 0 ? (
            <>
              <p>{t.feed.noChannels}</p>
              <button type="button" class="primary" onClick={goToChannels}>{t.feed.addChannels}</button>
            </>
          ) : (
            <p>
              {search.trim()
                ? hiddenWatched > 0 ? t.feed.allWatched : t.feed.noMatches
                : view.kind === 'uncategorised' && channels.length === 0
                  ? t.channels.allCategorised
                : isFeed && channels.length === 0
                  ? t.feed.noChannelsInView
                  : !isFeed && playlistVideos(data, view.kind === 'playlist' ? view.id : WATCH_LATER).length === 0
                    ? t.feed.noneSaved
                    : hiddenWatched > 0
                      ? t.feed.allWatched
                      : t.feed.noVideos}
            </p>
          )}
        </div>
      ) : (
        <ul class={data.settings.layout === 'list' ? 'videos lines' : 'videos'} aria-label={t.feed.list} ref={list}>
          {items.slice(0, limit).map((item, i) => (
            <VideoCard
              key={item.id}
              item={item}
              now={now}
              onOpen={() => change(i, '.watch', () => open(item))}
              onWatched={(on) => change(i, '.watched input', () => store.setWatched(item.id, on))}
              onMenu={(anchor) => setMenu({ item, index: i, anchor })}
            />
          ))}
        </ul>
      )}
      {items.length > limit && (
        <button
          type="button"
          class="more"
          onClick={() => {
            const first = limit;
            setLimit(limit + PAGE_SIZE);
            setTimeout(() => list.current?.children[first]?.querySelector<HTMLElement>('.watch')?.focus());
          }}
        >
          {t.feed.showMore}
        </button>
      )}
      {menu && <VideoMenu store={store} item={menu.item} anchor={menu.anchor} onClose={closeMenu} />}
    </>
  );
}

export function Progress({ done, total }: { done: number; total: number }) {
  return (
    <>
      <progress aria-label={t.feed.refreshing} value={done} max={total} />
      <span>{t.feed.progress(done, total)}</span>
    </>
  );
}

interface CardProps {
  item: ViewItem;
  now: Date;
  onOpen: () => void;
  onWatched: (on: boolean) => void;
  onMenu: (anchor: HTMLElement) => void;
}

function VideoCard({ item, now, onOpen, onWatched, onMenu }: CardProps) {
  return (
    <li class={item.watched ? 'video seen' : 'video'}>
      <div class="picture">
        <img src={item.thumbnail} alt="" width={320} height={180} loading="lazy" decoding="async" />
        {item.isShort && <span class="badge">{t.feed.short}</span>}
      </div>
      <h2>
        <button type="button" class="watch" onClick={onOpen} dir="auto" title={item.title}>{item.title}</button>
      </h2>
      <p class="meta">
        <span class="channel" dir="auto">{item.channelTitle}</span>
        <time dateTime={item.published}>{timeAgo(item.published, now, t.locale)}</time>
        {item.views !== null && <span>{t.feed.views(item.views, shortCount(item.views, t.locale))}</span>}
        {item.likes !== null && <span>{t.feed.likes(item.likes, shortCount(item.likes, t.locale))}</span>}
      </p>
      <div class="tools">
        <label class="check watched">
          <input
            type="checkbox"
            checked={item.watched}
            aria-label={`${t.feed.watched}: ${item.title}`}
            onChange={(e) => onWatched(e.currentTarget.checked)}
          />
          {t.feed.watched}
        </label>
        <button type="button" class="dots" aria-haspopup="dialog" aria-label={`${t.feed.more}: ${item.title}`} title={t.feed.more} onClick={(e) => onMenu(e.currentTarget)}>
          <span aria-hidden="true">⋮</span>
        </button>
      </div>
    </li>
  );
}
