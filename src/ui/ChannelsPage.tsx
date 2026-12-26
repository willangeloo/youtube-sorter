import { useRef, useState } from 'preact/hooks';
import { sortedCategories } from '../core/categories';
import { ChannelError } from '../core/channelResolver';
import { searchable } from '../core/feed';
import type { Channel } from '../core/model';
import type { AppStore } from '../core/store';
import { t } from '../strings';
import { CategoryPicker } from './CategoryPicker';
import type { Confirmation } from './Dialog';
import { FileButton } from './FileButton';
import { focusRow, useStore } from './hooks';
import { Panel } from './Panel';

interface Props {
  store: AppStore;
  ask: (confirmation: Confirmation) => void;
  focusHeading: () => void;
  /** Only the channels without a category. */
  uncategorised: boolean;
  initialSearch: string;
}

export function ChannelsPage({ store, ask, focusHeading, uncategorised, initialSearch }: Props) {
  const { data } = useStore(store);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; bad: boolean } | null>(null);
  const [search, setSearch] = useState(initialSearch);
  const [picking, setPicking] = useState<{ channel: Channel; index: number; anchor: HTMLElement } | null>(null);
  const list = useRef<HTMLUListElement>(null);

  const add = async (event: Event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const { added, title } = await store.addChannel(url);
      setMessage({ text: added ? t.channels.added(title) : t.channels.alreadyThere(title), bad: false });
      setUrl('');
    } catch (error) {
      setMessage({ text: t.channels.errors[error instanceof ChannelError ? error.code : 'network'], bad: true });
    } finally {
      setBusy(false);
    }
  };

  const importTakeout = (text: string) => {
    const { added, existing } = store.importTakeout(text);
    const none = added + existing === 0;
    setMessage({ text: none ? t.channels.takeoutEmpty : t.channels.imported(added, existing), bad: none });
  };

  const name = (c: Channel) => c.title || t.channels.untitled(c.id);
  const wanted = searchable(search.trim());
  const all = uncategorised ? data.channels.filter((c) => c.categoryIds.length === 0) : data.channels;
  const shown = all
    .filter((c) => searchable(name(c)).includes(wanted))
    .sort((a, b) => name(a).localeCompare(name(b), t.locale));

  const closePicker = () => {
    if (!picking) return;
    setPicking(null);
    const place = shown.findIndex((c) => c.id === picking.channel.id);
    setTimeout(() => focusRow(list.current, place < 0 ? picking.index : place, '.pick', focusHeading));
  };

  return (
    <>
      {!uncategorised && <>
      <form class="toolbar" onSubmit={(e) => void add(e)} noValidate>
        <label class="field">
          {t.channels.url}
          <input
            type="url"
            value={url}
            placeholder={t.channels.urlHint}
            onInput={(e) => setUrl(e.currentTarget.value)}
          />
        </label>
        <button type="submit" class="primary" aria-disabled={busy}>{busy ? t.channels.adding : t.channels.add}</button>
      </form>
      <FileButton label={t.channels.takeout} accept=".csv,text/csv" onText={importTakeout} />
      <p role="status" class={message?.bad ? 'message bad' : 'message'} dir="auto">{message?.text}</p>
      </>}

      {all.length === 0 ? (
        <p class="empty">{data.channels.length === 0 ? t.channels.empty : t.channels.allCategorised}</p>
      ) : (
        <>
          <div class="toolbar">
            <input
              type="search"
              aria-label={t.channels.search}
              placeholder={t.channels.search}
              value={search}
              onInput={(e) => setSearch(e.currentTarget.value)}
            />
            <span class="count">{t.channels.count(all.length)}</span>
          </div>
          {shown.length === 0 ? (
            <p class="empty">{t.channels.noMatches}</p>
          ) : (
            <ul class="rows" aria-label={t.channels.list} ref={list}>
              {shown.map((channel, index) => (
                <ChannelRow
                  key={channel.id}
                  store={store}
                  channel={channel}
                  name={name(channel)}
                  onPick={(anchor) => setPicking({ channel, index, anchor })}
                  onRemove={() =>
                    ask({
                      title: t.channels.confirmRemove(name(channel)),
                      text: t.channels.confirmRemoveText,
                      confirm: t.channels.confirmRemoveButton,
                      onConfirm: () => {
                        store.removeChannel(channel.id);
                        setTimeout(focusHeading);
                      },
                    })
                  }
                />
              ))}
            </ul>
          )}
        </>
      )}
      {picking && (
        <Panel label={`${t.channels.categories}: ${name(picking.channel)}`} anchor={picking.anchor} onClose={closePicker}>
          <CategoryPicker store={store} channelId={picking.channel.id} autofocus />
        </Panel>
      )}
    </>
  );
}

interface RowProps {
  store: AppStore;
  channel: Channel;
  name: string;
  onPick: (anchor: HTMLElement) => void;
  onRemove: () => void;
}

function ChannelRow({ store, channel, name, onPick, onRemove }: RowProps) {
  const { data, cache } = useStore(store);
  const failed = cache.feeds[channel.id]?.failed;
  const own = sortedCategories(data).filter((c) => channel.categoryIds.includes(c.id));
  return (
    <li class="row">
      <div class="about">
        <strong dir="auto">{name}</strong>
        {own.length > 0 && (
          <span class="tags">
            {own.map((c) => <span class="tag" key={c.id} data-color={c.color} dir="auto">{c.name}</span>)}
          </span>
        )}
        {failed && <span class="error">⚠ {t.channels.failed[failed]}</span>}
      </div>
      <button type="button" class="pick" aria-haspopup="dialog" aria-label={`${t.channels.categories}: ${name}`} onClick={(e) => onPick(e.currentTarget)}>
        {t.channels.categories} <span aria-hidden="true">▾</span>
      </button>
      <button type="button" aria-label={`${t.channels.remove}: ${name}`} onClick={onRemove}>{t.channels.remove}</button>
    </li>
  );
}
