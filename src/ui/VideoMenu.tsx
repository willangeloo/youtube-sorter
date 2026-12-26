import { useState } from 'preact/hooks';
import type { ViewItem } from '../core/feed';
import { WATCH_LATER } from '../core/model';
import type { NameProblem } from '../core/names';
import { playlistsWith } from '../core/playlists';
import type { AppStore } from '../core/store';
import { t } from '../strings';
import { CategoryPicker } from './CategoryPicker';
import { useStore } from './hooks';
import { playlistProblem } from './PlaylistsPage';
import { Panel } from './Panel';

interface Props {
  store: AppStore;
  item: ViewItem;
  anchor: HTMLElement;
  onClose: () => void;
}

/** The 3-dots menu of a video. */
export function VideoMenu({ store, item, anchor, onClose }: Props) {
  const { data } = useStore(store);
  const [name, setName] = useState('');
  const [problem, setProblem] = useState<NameProblem | null>(null);
  const inside = playlistsWith(data, item.id);

  const create = (event: Event) => {
    event.preventDefault();
    const found = store.createPlaylist(name, item);
    setProblem(found);
    if (!found) setName('');
  };

  return (
    <Panel label={item.title} anchor={anchor} onClose={onClose}>
      <fieldset>
        <legend>{t.menu.playlists}</legend>
        <ul class="choices">
          {[{ id: WATCH_LATER, name: t.nav.watchLater }, ...data.playlists].map((playlist, i) => (
            <li key={playlist.id}>
              <label class="check">
                <input
                  type="checkbox"
                  autofocus={i === 0}
                  checked={inside.includes(playlist.id)}
                  onChange={(e) => store.setInPlaylist(playlist.id, item, e.currentTarget.checked)}
                />
                <span dir="auto">{playlist.name}</span>
              </label>
            </li>
          ))}
        </ul>
        <form class="inline" onSubmit={create}>
          <input
            type="text"
            aria-label={t.playlists.name}
            placeholder={t.playlists.name}
            value={name}
            onInput={(e) => { setName(e.currentTarget.value); setProblem(null); }}
          />
          <button type="submit">{t.playlists.create}</button>
        </form>
        {problem && <p role="alert" class="bad">{playlistProblem(problem)}</p>}
      </fieldset>
      <fieldset>
        <legend dir="auto">{t.menu.categories(item.channelTitle)}</legend>
        <CategoryPicker store={store} channelId={item.channelId} />
      </fieldset>
    </Panel>
  );
}
