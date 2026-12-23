import { useRef, useState } from 'preact/hooks';
import { hidesWatched, selectView, type ViewItem } from '../core/feed';
import type { View } from '../core/model';
import type { AppStore } from '../core/store';
import { timeAgo } from '../core/timeAgo';
import { t } from '../strings';
import { isSecondClick, useNow, useStore } from './hooks';

const PAGE_SIZE = 60;

interface Props {
  store: AppStore;
  view: View;
  goToChannels: () => void;
  focusHeading: () => void;
}

export function FeedPage({ store, view, goToChannels, focusHeading }: Props) {
  const { data, cache, progress } = useStore(store);
  const now = useNow();
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [openFailed, setOpenFailed] = useState(false);
  const list = useRef<HTMLUListElement>(null);

  const isFeed = view.kind !== 'watchLater';
  const { items, hiddenWatched, hiddenShorts } = selectView(data, cache, view, search);
  const channels = data.channels.filter((c) =>
    view.kind === 'category' ? c.categoryIds.includes(view.id) : view.kind !== 'uncategorised' || c.categoryIds.length === 0,
  );
  const failed = isFeed ? channels.filter((c) => cache.feeds[c.id]?.failed).length : 0;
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
      const rows = list.current?.querySelectorAll<HTMLElement>(`:scope > li ${control}`);
      const next = rows?.[Math.min(index, rows.length - 1)];
      if (next) next.focus();
      else focusHeading();
    }));
  };

  return (
    <>
      <div class="toolbar">
        <input
          type="search"
          aria-label={t.feed.search}
          placeholder={t.feed.search}
          value={search}
          onInput={(e) => {
            setSearch(e.currentTarget.value);
            setLimit(PAGE_SIZE);
          }}
        />
        <label class="check">
          <input
            type="checkbox"
            checked={hidesWatched(data, view)}
            onChange={(e) => store.setHideWatched(view, e.currentTarget.checked)}
          />
          {t.feed.hideWatched}
        </label>
        {isFeed && (
          <button type="button" class="primary" disabled={data.channels.length === 0} aria-disabled={progress !== null} onClick={() => void store.refresh()}>
            {t.feed.refresh}
          </button>
        )}
      </div>
      {isFeed && (
        <div class="state">
          {progress ? (
            <>
              <progress aria-label={t.feed.refreshing} value={progress.done} max={progress.total} />
              <span>{t.feed.progress(progress.done, progress.total)}</span>
            </>
          ) : (
            <span>{cache.lastUpdated ? t.feed.lastUpdated(timeAgo(cache.lastUpdated, now, t.locale)) : t.feed.neverUpdated}</span>
          )}
          {hidden && <span>{hidden}</span>}
        </div>
      )}
      {!isFeed && hidden && <div class="state"><span>{hidden}</span></div>}
      {failed > 0 && !progress && (
        <div class="notice" role="alert">
          <p>{t.feed.failed(failed)}</p>
          <button type="button" onClick={goToChannels}>{t.feed.seeChannels}</button>
        </div>
      )}
      {openFailed && <div class="notice" role="alert"><p>{t.feed.openFailed}</p></div>}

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
                : view.kind === 'category' && channels.length === 0
                  ? t.feed.noChannelsInView
                  : !isFeed && data.watchLater.length === 0
                    ? t.feed.noWatchLater
                    : hiddenWatched > 0
                      ? t.feed.allWatched
                      : t.feed.noVideos}
            </p>
          )}
        </div>
      ) : (
        <ul class="videos" aria-label={t.feed.list} ref={list}>
          {items.slice(0, limit).map((item, i) => (
            <VideoCard
              key={item.id}
              item={item}
              now={now}
              onOpen={() => change(i, '.watch', () => open(item))}
              onWatched={(on) => change(i, '.watched input', () => store.setWatched(item.id, on))}
              onWatchLater={() => change(i, '.later', () => store.toggleWatchLater(item))}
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
    </>
  );
}

interface CardProps {
  item: ViewItem;
  now: Date;
  onOpen: () => void;
  onWatched: (on: boolean) => void;
  onWatchLater: () => void;
}

function VideoCard({ item, now, onOpen, onWatched, onWatchLater }: CardProps) {
  return (
    <li class={item.watched ? 'video seen' : 'video'}>
      <div class="picture">
        <img src={item.thumbnail} alt="" width={320} height={180} loading="lazy" decoding="async" />
        {item.isShort && <span class="badge">{t.feed.short}</span>}
      </div>
      <h2>
        <button type="button" class="watch" onClick={(e) => { if (!isSecondClick(e)) onOpen(); }} dir="auto" title={item.title}>{item.title}</button>
      </h2>
      <p class="meta">
        <span class="channel" dir="auto">{item.channelTitle}</span>
        <time dateTime={item.published}>{timeAgo(item.published, now, t.locale)}</time>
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
        <button type="button" class="later" aria-pressed={item.inWatchLater} aria-label={`${t.feed.watchLater}: ${item.title}`} onClick={onWatchLater}>
          {item.inWatchLater ? t.feed.saved : t.feed.watchLater}
        </button>
      </div>
    </li>
  );
}
