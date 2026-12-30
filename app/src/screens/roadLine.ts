import type { Position } from '../tracking/trip';
import type { Region } from './keepRegion';

type Point = [x: number, y: number];

/** The points that a line needs to stay within `off` of all of them. */
function simplified(points: readonly Point[], off: number): Point[] {
  const keep = new Set([0, points.length - 1]);
  const open: [number, number][] = [[0, points.length - 1]];
  while (open.length) {
    const [from, to] = open.pop()!;
    const [a, b] = [points[from], points[to]];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const long = dx * dx + dy * dy;
    let [furthest, most] = [-1, off];
    for (let i = from + 1; i < to; i++) {
      const [x, y] = [points[i][0] - a[0], points[i][1] - a[1]];
      const along = long ? Math.min(1, Math.max(0, (x * dx + y * dy) / long)) : 0;
      const away = Math.hypot(x - along * dx, y - along * dy);
      if (away > most) [furthest, most] = [i, away];
    }
    if (furthest < 0) continue;
    keep.add(furthest);
    open.push([from, furthest], [furthest, to]);
  }
  return [...keep].sort((a, b) => a - b).map((i) => points[i]);
}

/** The points between the start and the end of a rounded corner. */
const BENDS = [0, 0.25, 0.5, 0.75, 1];

/** Each corner as an arc that begins at most `radius` before it. */
function rounded(points: readonly Point[], radius: number): Point[] {
  return points.flatMap((corner, i) => {
    if (!i || i === points.length - 1) return [corner];
    const towards = (other: Point): Point => {
      const [dx, dy] = [other[0] - corner[0], other[1] - corner[1]];
      const length = Math.hypot(dx, dy);
      const part = Math.min(radius, length / 2) / length;
      return [corner[0] + dx * part, corner[1] + dy * part];
    };
    const [a, b] = [towards(points[i - 1]), towards(points[i + 1])];
    return BENDS.map((t): Point => {
      const at = (k: 0 | 1) => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * corner[k] + t * t * b[k];
      return [at(0), at(1)];
    });
  });
}

/** In points of the screen: less than the width of the line, so that it stays on its road. */
const OFF = 0.9;
const RADIUS = 6;

/**
 * A road for a small map of this width: without the jitter of its measurements, and with soft corners.
 * It ends where the road ends.
 */
export function smoothed(road: readonly Position[], region: Region, width: number): Position[] {
  if (road.length < 2) return [...road];
  const narrow = Math.cos((region.latitude * Math.PI) / 180);
  const scale = width / region.longitudeDelta;
  const points = road.map((p): Point => [p.longitude * scale, (p.latitude / narrow) * scale]);
  const line = simplified(points, OFF).filter(
    ([x, y], i, all) => !i || x !== all[i - 1][0] || y !== all[i - 1][1],
  );
  return rounded(line, RADIUS).map(([x, y]) => ({
    latitude: (y / scale) * narrow,
    longitude: x / scale,
  }));
}

/** The part of the road that a label may cover. */
const MOST_COVERED = 0.1;
/** Half the size of a mark. */
const MARK = 11;

/** Where a label stands: at the right or left of its point, and 1 above, 0 beside or -1 below it. */
export type LabelPlace = { side: 'left' | 'right'; rise: -1 | 0 | 1 };

/**
 * The place around a point where a label covers the least of the road, or null where it fits nowhere:
 * between the texts of the card, which end at `from`, and its edges, and beside the marks at both ends
 * of the road. `rise` is how far above or below the point it may stand. All in points of the screen.
 */
export function labelPlace(
  at: Position,
  road: readonly Position[],
  region: Region,
  map: { width: number; height: number; from: number },
  label: { width: number; height: number; rise: number },
): LabelPlace | null {
  const x = (p: Position) =>
    ((p.longitude - region.longitude) / region.longitudeDelta + 0.5) * map.width;
  const y = (p: Position) =>
    ((region.latitude - p.latitude) / region.latitudeDelta + 0.5) * map.height;
  const [px, py] = [x(at), y(at)];
  const half = label.height / 2;
  const ends = [road[0], road[road.length - 1]].filter(Boolean);
  const places = ([0, 1, -1] as const).flatMap((rise) =>
    (['right', 'left'] as const).map((side) => {
      const [left, right] = side === 'right' ? [px, px + label.width] : [px - label.width, px];
      const middle = py - rise * label.rise;
      const within = (p: Position, more: number) =>
        x(p) > left - more && x(p) < right + more && Math.abs(y(p) - middle) < half + more;
      return {
        side,
        rise,
        fits:
          left >= map.from &&
          right <= map.width - 4 &&
          middle - half >= 4 &&
          middle + half <= map.height - 4 &&
          !ends.some((p) => within(p, MARK)),
        covers: road.filter((p) => within(p, 0)).length,
      };
    }),
  );
  const [best] = places
    .filter(({ fits, covers }) => fits && covers <= road.length * MOST_COVERED)
    .sort((a, b) => a.covers - b.covers);
  return best ? { side: best.side, rise: best.rise } : null;
}
