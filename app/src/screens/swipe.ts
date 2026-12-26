/** The share of the width a drag has to cover to change the car. */
export const SWIPE_SHARE = 0.3;
/** A drag this fast changes it however short it is, in points per ms as PanResponder gives it. */
export const SWIPE_VELOCITY = 0.5;

/** The car a swipe leads to, or null to put the open one back. Left is next; both ends wrap. */
export function swipeTarget(
  dx: number,
  velocity: number,
  width: number,
  cars: readonly number[],
  open: number | undefined,
): number | null {
  const at = cars.findIndex((id) => id === open);
  if (cars.length < 2 || at < 0 || dx === 0) return null;
  // A flick counts only the way the drag went: flicking back is a change of mind.
  const onwards = velocity * Math.sign(dx);
  if (onwards <= -SWIPE_VELOCITY) return null;
  if (Math.abs(dx) < width * SWIPE_SHARE && onwards < SWIPE_VELOCITY) return null;
  return cars[(at + (dx < 0 ? 1 : cars.length - 1)) % cars.length];
}
