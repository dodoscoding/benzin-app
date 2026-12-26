/** When dragging the liquid ticks. Only moves give ticks, so they stop with the finger. */

export type Tick = 'soft' | 'light' | 'medium';

/** Points of travel, either way, between two ticks: the faster the finger, the denser they are. */
const TICK_DISTANCE = 12;
/** At most 20 ticks a second. */
const TICK_GAP_MS = 50;
/** Points a second from which a tick is light, and from which it is medium. To tune on an iPhone. */
const LIGHT_SPEED = 200;
const MEDIUM_SPEED = 600;
/** The most time one move counts for. After a longer gap the finger rested, so that isn't speed. */
const MOVE_MS = 32;

export type LiquidTicks = {
  tickedAt: number;
  /** When the finger last moved or landed. */
  movedAt: number;
  /** Travel towards the next tick. */
  travel: number;
  /** Travel and time since the last tick or rest, for the speed. */
  path: number;
  spent: number;
};

export const startTicks = (time: number): LiquidTicks => ({
  tickedAt: -Infinity,
  movedAt: time,
  travel: 0,
  path: 0,
  spent: 0,
});

/** Takes one move of the finger. `level` is how full the bar is: an empty one is silent. */
export function liquidTick(
  ticks: LiquidTicks,
  dx: number,
  time: number,
  level: number,
): { ticks: LiquidTicks; tick: Tick | null } {
  const gap = time - ticks.movedAt,
    rested = gap > MOVE_MS;
  const moved = {
    ...ticks,
    movedAt: time,
    path: (rested ? 0 : ticks.path) + Math.abs(dx),
    spent: (rested ? 0 : ticks.spent) + Math.min(gap, MOVE_MS),
  };
  // Travel this soon after a tick is dropped, so that a burst can't tick later.
  if (level === 0 || time - ticks.tickedAt < TICK_GAP_MS) return { ticks: moved, tick: null };
  const travel = ticks.travel + Math.abs(dx);
  if (travel < TICK_DISTANCE) return { ticks: { ...moved, travel }, tick: null };
  // Two moves can carry the same time.
  const speed = (moved.path * 1000) / Math.max(moved.spent, 1);
  const tick = speed >= MEDIUM_SPEED ? 'medium' : speed >= LIGHT_SPEED ? 'light' : 'soft';
  return { ticks: { ...moved, tickedAt: time, travel: 0, path: 0, spent: 0 }, tick };
}
