import { useEffect, useReducer } from 'preact/hooks';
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
