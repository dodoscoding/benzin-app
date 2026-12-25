type Point = { x: number; y: number };
/**
 * Where a car's wheels touch the ground in its picture, as shares of the width and the height: the
 * one nearest to the camera and its neighbours to the left and the right.
 */
export type Stance = { left: Point; near: Point; right: Point };

/** The middle of all bundled garage photos, which were taken from nearly the same place. */
export const usualStance: Stance = {
  left: { x: 0.163, y: 0.79 },
  near: { x: 0.5, y: 0.824 },
  right: { x: 0.849, y: 0.758 },
};
/** The drawn cars, seen from the side with both wheels at the same height. */
export const sideStance: Stance = {
  left: { x: 0.19, y: 1 },
  near: { x: 0.19, y: 1 },
  right: { x: 0.81, y: 1 },
};

/** Reads the wheels from the lowest solid pixel of every column, -1 for an empty one. */
export function stanceFrom(
  lowest: readonly number[],
  width: number,
  height: number,
): Stance | undefined {
  const first = lowest.findIndex((y) => y >= 0);
  if (first < 0) return undefined;
  const last = lowest.findLastIndex((y) => y >= 0);
  const wheel = (from: number, to: number): Point => {
    const start = Math.round(first + from * (last - first));
    const part = lowest.slice(start, Math.round(first + to * (last - first)));
    const y = Math.max(...part);
    const touching = part.flatMap((value, i) => (value >= y - 1 ? [i] : []));
    return { x: (start + touching[touching.length >> 1]) / width, y: (y + 1) / height };
  };
  const stance = { left: wheel(0, 0.25), near: wheel(0.25, 0.65), right: wheel(0.7, 1) };
  const { left, near, right } = stance;
  // The near wheel is always the lowest, and none is far above it.
  const plausible = [left, right].every(({ y }) => y < near.y && near.y - y < 0.16);
  return plausible ? stance : undefined;
}

const rise = (a: Point, b: Point) => Math.abs((a.y - b.y) / (a.x - b.x));
/** Most cars face left. Their long side, to the right, rises more steeply than the front. */
export const isMirrored = ({ left, near, right }: Stance) =>
  rise(near, left) > 1.25 * rise(near, right);
