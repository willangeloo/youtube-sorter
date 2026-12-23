import type { UserData } from './model';

export type NameProblem = 'length' | 'duplicate';

const MAX_NAME = 50;
const comparable = (name: string) => name.trim().normalize('NFC').toLowerCase();

/** Pass the category's own id when renaming, so it does not clash with itself. */
export function checkCategoryName(data: UserData, name: string, ownId?: string): NameProblem | null {
  const length = [...name.trim()].length;
  if (length < 1 || length > MAX_NAME) return 'length';
  const clash = data.categories.some((c) => c.id !== ownId && comparable(c.name) === comparable(name));
  return clash ? 'duplicate' : null;
}

export function moveCategory(data: UserData, id: string, step: -1 | 1): UserData {
  const from = data.categories.findIndex((c) => c.id === id);
  const to = from + step;
  const categories = [...data.categories];
  const [moved] = from < 0 ? [] : categories.splice(from, 1);
  if (!moved || to < 0 || to > categories.length) return data;
  categories.splice(to, 0, moved);
  return { ...data, categories };
}

export function deleteCategory(data: UserData, id: string): UserData {
  const key = `category:${id}`;
  return {
    ...data,
    categories: data.categories.filter((c) => c.id !== id),
    channels: data.channels.map((c) => ({ ...c, categoryIds: c.categoryIds.filter((own) => own !== id) })),
    settings: { ...data.settings, showWatchedIn: data.settings.showWatchedIn.filter((k) => k !== key) },
  };
}
