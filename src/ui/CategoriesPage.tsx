import { useEffect, useRef, useState } from 'preact/hooks';
import type { NameProblem } from '../core/categories';
import type { Category } from '../core/model';
import type { AppStore } from '../core/store';
import { t } from '../strings';
import type { Confirmation } from './Dialog';
import { isSecondClick, useStore } from './hooks';

interface Props {
  store: AppStore;
  ask: (confirmation: Confirmation) => void;
  focusHeading: () => void;
}

export function CategoriesPage({ store, ask, focusHeading }: Props) {
  const { data } = useStore(store);
  const [name, setName] = useState('');
  const [problem, setProblem] = useState<NameProblem | null>(null);

  const create = (event: Event) => {
    event.preventDefault();
    const found = store.createCategory(name);
    setProblem(found);
    if (!found) setName('');
  };

  return (
    <>
      <form class="toolbar" onSubmit={create}>
        <label class="field">
          {t.categories.name}
          <input type="text" value={name} onInput={(e) => { setName(e.currentTarget.value); setProblem(null); }} />
        </label>
        <button type="submit" class="primary" onClick={(e) => { if (isSecondClick(e)) e.preventDefault(); }}>{t.categories.create}</button>
      </form>
      <p role="status" class="message bad">{problem && t.categories.problems[problem]}</p>
      {data.categories.length === 0 ? (
        <p class="empty">{t.categories.empty}</p>
      ) : (
        <ul class="rows" aria-label={t.categories.list}>
          {data.categories.map((category, i) => (
            <CategoryRow
              key={category.id}
              store={store}
              category={category}
              channels={data.channels.filter((c) => c.categoryIds.includes(category.id)).length}
              first={i === 0}
              last={i === data.categories.length - 1}
              onDelete={() =>
                ask({
                  title: t.categories.confirmDelete(category.name),
                  text: t.categories.confirmDeleteText,
                  confirm: t.categories.confirmDeleteButton,
                  onConfirm: () => {
                    store.deleteCategory(category.id);
                    setTimeout(focusHeading);
                  },
                })
              }
            />
          ))}
        </ul>
      )}
    </>
  );
}

interface RowProps {
  store: AppStore;
  category: Category;
  channels: number;
  first: boolean;
  last: boolean;
  onDelete: () => void;
}

function CategoryRow({ store, category, channels, first, last, onDelete }: RowProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const [problem, setProblem] = useState<NameProblem | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const renameButton = useRef<HTMLButtonElement>(null);
  const editing = draft !== null;
  useEffect(() => {
    if (editing) input.current?.select();
  }, [editing]);

  const close = () => {
    setDraft(null);
    setProblem(null);
    setTimeout(() => renameButton.current?.focus());
  };

  const move = (step: -1 | 1, button: HTMLElement) => {
    store.moveCategory(category.id, step);
    // Moving the row in the page drops the focus.
    setTimeout(() => button.focus());
  };

  if (editing) {
    return (
      <li class="row">
        <form
          class="toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            const found = store.renameCategory(category.id, draft);
            if (found) setProblem(found);
            else close();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') close();
          }}
        >
          <input ref={input} type="text" aria-label={t.categories.newName(category.name)} value={draft} onInput={(e) => setDraft(e.currentTarget.value)} />
          <button type="submit" class="primary">{t.categories.save}</button>
          <button type="button" onClick={close}>{t.cancel}</button>
        </form>
        {problem && <p role="alert" class="message bad">{t.categories.problems[problem]}</p>}
      </li>
    );
  }
  return (
    <li class="row">
      <div class="about">
        <strong dir="auto">{category.name}</strong>
        <span class="muted">{t.categories.channelCount(channels)}</span>
      </div>
      <button type="button" aria-disabled={first} aria-label={`${t.categories.moveUp}: ${category.name}`} title={t.categories.moveUp} onClick={(e) => move(-1, e.currentTarget)}>↑</button>
      <button type="button" aria-disabled={last} aria-label={`${t.categories.moveDown}: ${category.name}`} title={t.categories.moveDown} onClick={(e) => move(1, e.currentTarget)}>↓</button>
      <button ref={renameButton} type="button" aria-label={`${t.categories.rename}: ${category.name}`} onClick={() => setDraft(category.name)}>{t.categories.rename}</button>
      <button type="button" aria-label={`${t.categories.remove}: ${category.name}`} onClick={onDelete}>{t.categories.remove}</button>
    </li>
  );
}
