import type { Category } from '../core/model';
import type { NameProblem } from '../core/names';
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

const problemText = (problem: NameProblem) => t.categories.problems[problem];

export function CategoriesPage({ store, ask, focusHeading }: Props) {
  const { data } = useStore(store);
  const { categories } = data;

  const move = (category: Category, step: -1 | 1, button: HTMLElement) => {
    store.moveCategory(category.id, step);
    // Moving the row in the page drops the focus.
    setTimeout(() => button.focus());
  };
  const remove = (category: Category) =>
    ask({
      title: t.categories.confirmDelete(category.name),
      text: t.categories.confirmDeleteText,
      confirm: t.categories.confirmDeleteButton,
      onConfirm: () => {
        store.deleteCategory(category.id);
        setTimeout(focusHeading);
      },
    });

  return (
    <>
      <NameForm label={t.categories.name} create={t.categories.create} onCreate={(name) => store.createCategory(name)} problemText={problemText} />
      {categories.length === 0 ? (
        <p class="empty">{t.categories.empty}</p>
      ) : (
        <ul class="rows" aria-label={t.categories.list}>
          {categories.map((category, i) => (
            <NameRow
              key={category.id}
              name={category.name}
              about={t.categories.channelCount(data.channels.filter((c) => c.categoryIds.includes(category.id)).length)}
              onRename={(name) => store.renameCategory(category.id, name)}
              onDelete={() => remove(category)}
              problemText={problemText}
            >
              <button
                type="button"
                class="toggle"
                aria-pressed={category.favourite}
                aria-label={`${t.categories.favourite}: ${category.name}`}
                onClick={() => store.setFavourite(category.id, !category.favourite)}
              >
                <span aria-hidden="true">{category.favourite ? '★' : '☆'} </span>
                {t.categories.favourite}
              </button>
              <button type="button" aria-disabled={i === 0} aria-label={`${t.categories.moveUp}: ${category.name}`} title={t.categories.moveUp} onClick={(e) => move(category, -1, e.currentTarget)}>↑</button>
              <button type="button" aria-disabled={i === categories.length - 1} aria-label={`${t.categories.moveDown}: ${category.name}`} title={t.categories.moveDown} onClick={(e) => move(category, 1, e.currentTarget)}>↓</button>
            </NameRow>
          ))}
        </ul>
      )}
    </>
  );
}
