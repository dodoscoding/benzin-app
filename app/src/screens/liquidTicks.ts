/** When dragging the liquid ticks. Only moves give ticks, so they stop with the finger. */

export type Tick = 'soft' | 'light' | 'medium';

/** Points of travel, either way, between two ticks: the faster the finger, the denser they are. */
const TICK_DISTANCE = 12;
/** At most 20 ticks a second. */
const TICK_GAP_MS = 50;
/** Points a second from which a tick is light, and from which it is medium. To tune on an iPhone. */
const LIGHT_SPEED = 200;
const MEDIUM_SPEED = 600;

export type LiquidTicks = {
  /** When the last tick was, or else when the finger last rested before the drag. */
  since: number;
  ticked: boolean;
  /** Travel towards the next tick. */
  travel: number;
  /** All travel since `since`, for the speed. */
  path: number;
};

export const startTicks = (time: number): LiquidTicks => ({
  since: time,
  ticked: false,
  travel: 0,
  path: 0,
});

/** Takes one move of the finger. `level` is how full the bar is: an empty one is silent. */
export function liquidTick(
  ticks: LiquidTicks,
  dx: number,
  time: number,
  level: number,
): { ticks: LiquidTicks; tick: Tick | null } {
  const elapsed = time - ticks.since,
    path = ticks.path + Math.abs(dx);
  // Travel this soon after a tick is dropped, so that a burst can't tick later.
  if (level === 0 || (ticks.ticked && elapsed < TICK_GAP_MS))
    return { ticks: { ...ticks, path }, tick: null };
  const travel = ticks.travel + Math.abs(dx);
  if (travel < TICK_DISTANCE) return { ticks: { ...ticks, travel, path }, tick: null };
  // Two moves can carry the same time.
  const speed = (path * 1000) / Math.max(elapsed, 1);
  const tick = speed >= MEDIUM_SPEED ? 'medium' : speed >= LIGHT_SPEED ? 'light' : 'soft';
  return { ticks: { since: time, ticked: true, travel: 0, path: 0 }, tick };
}
