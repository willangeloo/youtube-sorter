import { useEffect, useLayoutEffect, useReducer } from 'preact/hooks';
import type { Theme } from '../core/model';
import type { AppStore, State } from '../core/store';

/** The store's current state; re-renders on every change. */
export function useStore(store: AppStore): Readonly<State> {
  const [, update] = useReducer((n: number) => n + 1, 0);
  useEffect(() => store.subscribe(() => update(undefined)), [store]);
  return store.state;
}

/** The current time, updated every minute so "5 minutes ago" stays true. */
export function useNow(): Date {
  const [now, tick] = useReducer(() => new Date(), null, () => new Date());
  useEffect(() => {
    const timer = setInterval(() => tick(undefined), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/**
 * Ignores the second half of a double click everywhere. Lists and dialogs change under the pointer,
 * so it could confirm a removal or change the next video. Keyboard presses are never affected.
 */
export function useSingleClicks(): void {
  useEffect(() => {
    const ignoreSecond = (event: MouseEvent) => {
      if (event.detail <= 1) return;
      event.preventDefault();
      event.stopPropagation();
    };
    document.addEventListener('click', ignoreSecond, true);
    return () => document.removeEventListener('click', ignoreSecond, true);
  }, []);
}

const systemDark = window.matchMedia('(prefers-color-scheme: dark)');

/** Puts "light" or "dark" on the page's root, for style.css. */
export function applyTheme(theme: Theme): void {
  const system = systemDark.matches ? 'dark' : 'light';
  document.documentElement.dataset['theme'] = theme === 'system' ? system : theme;
}

export function useTheme(theme: Theme): void {
  useLayoutEffect(() => {
    const apply = () => applyTheme(theme);
    apply();
    systemDark.addEventListener('change', apply);
    return () => systemDark.removeEventListener('change', apply);
  }, [theme]);
}

/** Focuses the control in the row at this place, or the last row if there are fewer, or else runs `fallback`. */
export function focusRow(list: HTMLElement | null, index: number, control: string, fallback: () => void): void {
  const found = list?.querySelectorAll<HTMLElement>(`:scope > li ${control}`);
  const next = found?.[Math.min(index, found.length - 1)];
  if (next) next.focus();
  else fallback();
}
