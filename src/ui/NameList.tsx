import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { NameProblem } from '../core/names';
import { t } from '../strings';

interface FormProps {
  label: string;
  create: string;
  onCreate: (name: string) => NameProblem | null;
  problemText: (problem: NameProblem) => string;
}

/** The form that makes a new category or playlist. */
export function NameForm({ label, create, onCreate, problemText }: FormProps) {
  const [name, setName] = useState('');
  const [problem, setProblem] = useState<NameProblem | null>(null);
  const submit = (event: Event) => {
    event.preventDefault();
    const found = onCreate(name);
    setProblem(found);
    if (!found) setName('');
  };
  return (
    <>
      <form class="toolbar" onSubmit={submit}>
        <label class="field">
          {label}
          <input type="text" value={name} onInput={(e) => { setName(e.currentTarget.value); setProblem(null); }} />
        </label>
        <button type="submit" class="primary">{create}</button>
      </form>
      <p role="status" class="message bad">{problem && problemText(problem)}</p>
    </>
  );
}

interface RowProps {
  name: string;
  about: string;
  onRename: (name: string) => NameProblem | null;
  onDelete: () => void;
  problemText: (problem: NameProblem) => string;
  /** Extra buttons. */
  children?: ComponentChildren;
}

/** A category or playlist that can be renamed and deleted. */
export function NameRow({ name, about, onRename, onDelete, problemText, children }: RowProps) {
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

  if (editing) {
    return (
      <li class="row">
        <form
          class="toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            const found = onRename(draft);
            if (found) setProblem(found);
            else close();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') close();
          }}
        >
          <input ref={input} type="text" aria-label={t.categories.newName(name)} value={draft} onInput={(e) => setDraft(e.currentTarget.value)} />
          <button type="submit" class="primary">{t.categories.save}</button>
          <button type="button" onClick={close}>{t.cancel}</button>
        </form>
        {problem && <p role="alert" class="message bad">{problemText(problem)}</p>}
      </li>
    );
  }
  return (
    <li class="row">
      <div class="about">
        <strong dir="auto">{name}</strong>
        <span class="muted">{about}</span>
      </div>
      {children}
      <button ref={renameButton} type="button" aria-label={`${t.categories.rename}: ${name}`} onClick={() => setDraft(name)}>{t.categories.rename}</button>
      <button type="button" aria-label={`${t.categories.remove}: ${name}`} onClick={onDelete}>{t.categories.remove}</button>
    </li>
  );
}
