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

/** True for the second half of a double click, so it does not open or create something twice. */
export const isSecondClick = (event: MouseEvent) => event.detail > 1;
