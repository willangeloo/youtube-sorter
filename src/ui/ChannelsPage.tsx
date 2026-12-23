import { useState } from 'preact/hooks';
import { ChannelError } from '../core/channelResolver';
import { searchable } from '../core/feed';
import type { Channel } from '../core/model';
import type { AppStore } from '../core/store';
import { t } from '../strings';
import type { Confirmation } from './Dialog';
import { FileButton } from './FileButton';
import { useStore } from './hooks';

interface Props {
  store: AppStore;
  ask: (confirmation: Confirmation) => void;
  focusHeading: () => void;
}

export function ChannelsPage({ store, ask, focusHeading }: Props) {
  const { data } = useStore(store);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; bad: boolean } | null>(null);
  const [search, setSearch] = useState('');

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
  const shown = data.channels
    .filter((c) => searchable(name(c)).includes(wanted))
    .sort((a, b) => name(a).localeCompare(name(b), t.locale));

  return (
    <>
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

      {data.channels.length === 0 ? (
        <p class="empty">{t.channels.empty}</p>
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
            <span class="count">{t.channels.count(data.channels.length)}</span>
          </div>
          {shown.length === 0 ? (
            <p class="empty">{t.channels.noMatches}</p>
          ) : (
            <ul class="rows" aria-label={t.channels.list}>
              {shown.map((channel) => (
                <ChannelRow
                  key={channel.id}
                  store={store}
                  channel={channel}
                  name={name(channel)}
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
    </>
  );
}

function ChannelRow({ store, channel, name, onRemove }: { store: AppStore; channel: Channel; name: string; onRemove: () => void }) {
  const { data, cache } = useStore(store);
  const [open, setOpen] = useState(false);
  const failed = cache.feeds[channel.id]?.failed;
  const own = data.categories.filter((c) => channel.categoryIds.includes(c.id));
  return (
    <li class="row">
      <div class="about">
        <strong dir="auto">{name}</strong>
        {own.length > 0 && <span class="muted" dir="auto">{own.map((c) => c.name).join(', ')}</span>}
        {failed && <span class="error">⚠ {t.channels.failed[failed]}</span>}
      </div>
      <button type="button" aria-expanded={open} aria-label={`${t.channels.categories}: ${name}`} onClick={() => setOpen(!open)}>
        {t.channels.categories}
      </button>
      <button type="button" aria-label={`${t.channels.remove}: ${name}`} onClick={onRemove}>{t.channels.remove}</button>
      {open && (
        <fieldset aria-label={`${t.channels.categories}: ${name}`}>
          {data.categories.length === 0 && <p>{t.channels.noCategories}</p>}
          {data.categories.map((c) => (
            <label class="check" key={c.id}>
              <input
                type="checkbox"
                checked={channel.categoryIds.includes(c.id)}
                onChange={(e) => store.setChannelCategory(channel.id, c.id, e.currentTarget.checked)}
              />
              <span dir="auto">{c.name}</span>
            </label>
          ))}
        </fieldset>
      )}
    </li>
  );
}
