import { searchable } from './feed';
import type { Category, UserData } from './model';
import { checkName, type NameProblem } from './names';

/** Pass the category's own id when renaming, so it does not clash with itself. */
export function checkCategoryName(data: UserData, name: string, ownId?: string): NameProblem | null {
  return checkName(name, data.categories.filter((c) => c.id !== ownId).map((c) => c.name));
}

/** In alphabetical order; with a filter, only those whose name contains it. */
export function sortedCategories(data: UserData, filter = ''): Category[] {
  const wanted = searchable(filter.trim());
  return data.categories
    .filter((c) => searchable(c.name).includes(wanted))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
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
    settings: { ...data.settings, hideWatchedIn: data.settings.hideWatchedIn.filter((k) => k !== key) },
  };
}
