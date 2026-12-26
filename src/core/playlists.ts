import { WATCH_LATER, type SavedVideo, type UserData } from './model';
import { checkName, type NameProblem } from './names';

/** "Watch later" is taken by the built-in playlist. Pass the playlist's own id when renaming. */
export function checkPlaylistName(data: UserData, name: string, ownId?: string): NameProblem | null {
  return checkName(name, ['Watch later', ...data.playlists.filter((p) => p.id !== ownId).map((p) => p.name)]);
}

/** The videos of Watch later or a playlist; none if it does not exist. */
export function playlistVideos(data: UserData, id: string): SavedVideo[] {
  return id === WATCH_LATER ? data.watchLater : (data.playlists.find((p) => p.id === id)?.videos ?? []);
}

/** Ids of the playlists that hold the video, Watch later first. */
export function playlistsWith(data: UserData, videoId: string): string[] {
  return [WATCH_LATER, ...data.playlists.map((p) => p.id)].filter((id) =>
    playlistVideos(data, id).some((v) => v.id === videoId),
  );
}
