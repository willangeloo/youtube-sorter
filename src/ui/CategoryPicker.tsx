import { useState } from 'preact/hooks';
import { sortedCategories } from '../core/categories';
import type { AppStore } from '../core/store';
import { t } from '../strings';
import { useStore } from './hooks';

/** The categories of a channel: all of them in alphabetical order, with a box that filters the list. */
export function CategoryPicker({ store, channelId, autofocus }: { store: AppStore; channelId: string; autofocus?: boolean }) {
  const { data } = useStore(store);
  const [filter, setFilter] = useState('');
  const channel = data.channels.find((c) => c.id === channelId);
  if (!channel) return <p class="muted">{t.menu.notInList}</p>;
  if (data.categories.length === 0) return <p class="muted">{t.channels.noCategories}</p>;
  const shown = sortedCategories(data, filter);
  return (
    <>
      <input
        type="search"
        autofocus={autofocus}
        aria-label={t.categories.filter}
        placeholder={t.categories.filter}
        value={filter}
        onInput={(e) => setFilter(e.currentTarget.value)}
      />
      {shown.length === 0 && <p class="muted">{t.categories.noMatches}</p>}
      <ul class="choices">
        {shown.map((c) => (
          <li key={c.id}>
            <label class="check">
              <input
                type="checkbox"
                checked={channel.categoryIds.includes(c.id)}
                onChange={(e) => store.setChannelCategory(channelId, c.id, e.currentTarget.checked)}
              />
              <span dir="auto">{c.name}</span>
            </label>
          </li>
        ))}
      </ul>
    </>
  );
}
