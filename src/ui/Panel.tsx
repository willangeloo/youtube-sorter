import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { t } from '../strings';

const GAP = 8;

interface Props {
  label: string;
  /** The button it opens under. */
  anchor: HTMLElement;
  onClose: () => void;
  children: ComponentChildren;
}

/** A small window under a button. The browser's modal dialog traps focus and closes with Escape. */
export function Panel({ label, anchor, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const panel = dialog.current;
    if (!panel) return;
    panel.showModal();
    const button = anchor.getBoundingClientRect();
    let top = button.bottom + GAP;
    const place = () => {
      const left = Math.max(GAP, Math.min(button.left, document.documentElement.clientWidth - panel.offsetWidth - GAP));
      // Only ever moves up, so it does not jump while the list is filtered.
      top = Math.max(GAP, Math.min(top, window.innerHeight - panel.offsetHeight - GAP));
      panel.style.left = `${left}px`;
      panel.style.top = `${top}px`;
    };
    place();
    const resized = new ResizeObserver(place);
    resized.observe(panel);
    window.addEventListener('resize', place);
    return () => {
      resized.disconnect();
      window.removeEventListener('resize', place);
    };
  }, []);

  const pressedOutside = useRef(false);
  /** The area around the dialog also reports the dialog as the target. */
  const isOutside = ({ target, clientX: x, clientY: y }: MouseEvent) => {
    if (!dialog.current || target !== dialog.current) return false;
    const box = dialog.current.getBoundingClientRect();
    return x < box.left || x > box.right || y < box.top || y > box.bottom;
  };

  return (
    <dialog
      ref={dialog}
      class="panel"
      aria-label={label}
      onClose={onClose}
      // Both, so that selecting text and letting go outside does not close it.
      onMouseDown={(e) => { pressedOutside.current = isOutside(e); }}
      onClick={(e) => { if (pressedOutside.current && isOutside(e)) dialog.current?.close(); }}
    >
      <div class="panel-head">
        <strong dir="auto">{label}</strong>
        <button type="button" onClick={() => dialog.current?.close()}>{t.menu.close}</button>
      </div>
      {children}
    </dialog>
  );
}
