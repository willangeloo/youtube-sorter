import { useEffect, useRef } from 'preact/hooks';
import { t } from '../strings';

export interface Confirmation {
  title: string;
  text: string;
  confirm: string;
  onConfirm: () => void;
}

/** Asks before something destructive. The browser's modal dialog traps focus and closes with Escape. */
export function ConfirmDialog({ title, text, confirm, onConfirm, onClose }: Confirmation & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);
  return (
    <dialog ref={dialog} aria-labelledby="dialog-title" aria-describedby="dialog-text" onClose={onClose}>
      <h2 id="dialog-title" dir="auto">{title}</h2>
      <p id="dialog-text">{text}</p>
      <div class="actions">
        <button type="button" autofocus onClick={() => dialog.current?.close()}>{t.cancel}</button>
        <button
          type="button"
          class="danger"
          onClick={() => {
            dialog.current?.close();
            onConfirm();
          }}
        >
          {confirm}
        </button>
      </div>
    </dialog>
  );
}
