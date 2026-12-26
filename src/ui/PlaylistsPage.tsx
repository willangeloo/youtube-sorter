import type { NameProblem } from '../core/names';
import type { Playlist } from '../core/model';
import type { AppStore } from '../core/store';
import { t } from '../strings';
import type { Confirmation } from './Dialog';
import { useStore } from './hooks';
import { NameForm, NameRow } from './NameList';

interface Props {
  store: AppStore;
  ask: (confirmation: Confirmation) => void;
  focusHeading: () => void;
}

export const playlistProblem = (problem: NameProblem) =>
  problem === 'duplicate' ? t.playlists.duplicate : t.categories.problems.length;

export function PlaylistsPage({ store, ask, focusHeading }: Props) {
  const { playlists } = useStore(store).data;
  const remove = (playlist: Playlist) =>
    ask({
      title: t.playlists.confirmDelete(playlist.name),
      text: t.playlists.confirmDeleteText,
      confirm: t.playlists.confirmDeleteButton,
      onConfirm: () => {
        store.deletePlaylist(playlist.id);
        setTimeout(focusHeading);
      },
    });
  return (
    <>
      <NameForm label={t.playlists.name} create={t.playlists.create} onCreate={(name) => store.createPlaylist(name)} problemText={playlistProblem} />
      {playlists.length === 0 ? (
        <p class="empty">{t.playlists.empty}</p>
      ) : (
        <ul class="rows" aria-label={t.playlists.list}>
          {playlists.map((playlist) => (
            <NameRow
              key={playlist.id}
              name={playlist.name}
              about={t.playlists.videoCount(playlist.videos.length)}
              onRename={(name) => store.renamePlaylist(playlist.id, name)}
              onDelete={() => remove(playlist)}
              problemText={playlistProblem}
            />
          ))}
        </ul>
      )}
    </>
  );
}
