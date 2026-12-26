export type NameProblem = 'length' | 'duplicate';

const MAX_NAME = 50;
const comparable = (name: string) => name.trim().normalize('NFC').toLowerCase();

/** Names of categories and playlists: 1 to 50 characters, and none of `taken`, ignoring case. */
export function checkName(name: string, taken: string[]): NameProblem | null {
  const length = [...name.trim()].length;
  if (length < 1 || length > MAX_NAME) return 'length';
  return taken.some((other) => comparable(other) === comparable(name)) ? 'duplicate' : null;
}
