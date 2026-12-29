import { distanceKm, type RoutePoint } from '../tracking/trip';

/** Where each speed begins, in km/h. The colours are told apart on the map and on its satellite photo. */
export const speeds = [
  { from: 0, color: '#f0483e' },
  { from: 30, color: '#f9a825' },
  { from: 60, color: '#22b573' },
  { from: 90, color: '#2f8dff' },
] as const;

/** Points on either side that a speed is compared with. Their middle one counts, against wrong measurements. */
const AROUND = 2;
/** A stretch with fewer points joins the one before it. */
const LEAST_POINTS = 4;

/** The index in `speeds` at each point. Null when the route has no speeds. */
export function bandsOf(points: readonly RoutePoint[]): number[] | null {
  const known = (p: RoutePoint) => p.speed !== undefined && p.speed >= 0;
  if (!points.some(known)) return null;
  let last: number | undefined;
  const bands = points.map((_, i) => {
    const near = points.slice(Math.max(0, i - AROUND), i + AROUND + 1).filter(known);
    if (near.length) {
      const sorted = near.map((p) => p.speed! * 3.6).sort((a, b) => a - b);
      const kmh = sorted[Math.floor(sorted.length / 2)];
      last = speeds.findLastIndex(({ from }) => kmh >= from);
    }
    return last;
  });
  const first = bands.find((band) => band !== undefined)!;
  const filled = bands.map((band) => band ?? first);
  for (let start = 0; start < filled.length;) {
    let end = start + 1;
    while (end < filled.length && filled[end] === filled[start]) end++;
    if (start > 0 && end - start < LEAST_POINTS) filled.fill(filled[start - 1], start, end);
    start = end;
  }
  return filled;
}

/** A route in pieces of one speed. Each begins where the one before it ends, so there is no gap. */
export function speedRuns(points: readonly RoutePoint[]) {
  const bands = bandsOf(points);
  if (!bands || points.length < 2) return null;
  const runs: { band: number; points: RoutePoint[] }[] = [];
  for (let i = 1; i < points.length; i++) {
    const run = runs[runs.length - 1];
    if (run?.band === bands[i]) run.points.push(points[i]);
    else runs.push({ band: bands[i], points: [points[i - 1], points[i]] });
  }
  return runs;
}

/** How much of the way was driven at each speed, from 0 to 1. Null when the route has no speeds. */
export function speedShares(points: readonly RoutePoint[]): number[] | null {
  const runs = speedRuns(points);
  if (!runs) return null;
  const km = speeds.map(() => 0);
  for (const { band, points } of runs) {
    for (let i = 1; i < points.length; i++) km[band] += distanceKm(points[i - 1], points[i]);
  }
  const whole = km.reduce((a, b) => a + b, 0);
  return whole > 0 ? km.map((part) => part / whole) : null;
}
