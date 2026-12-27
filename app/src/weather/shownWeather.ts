import type { Forecast } from './forecast';

/** The weather on the tyre page and what is said beside it. */
export type Shown = { weather?: Forecast; note: string; noAccess?: boolean };

/**
 * What stays on the page after a request. One that got no weather keeps what is shown, unless
 * location access is gone.
 */
export const shownAfter = (shown: Shown, next: Shown) =>
  next.weather || next.noAccess || !shown.weather ? next : shown;

/** Call it when a request starts. What it returns says whether no other has started since. */
export function latestOnly() {
  let started = 0;
  return () => {
    const mine = ++started;
    return () => mine === started;
  };
}
