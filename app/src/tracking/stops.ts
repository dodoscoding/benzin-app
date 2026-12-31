import { distanceKm, type Position, type RoutePoint } from './trip';

/** Longer than traffic lights. Also what a stop at a petrol station takes. */
export const STOP_MS = 3 * 60_000;
/** An inexact position moves this much while the car stands. */
const SAME_PLACE_KM = 0.06;
/** While the car stands, no points come. The next one is recorded only once it drives again. */
const GAP_MS = 60_000;
const CRAWLING_KMH = 5;

export type TripStop = Position & { from: number; until: number };

/** Where the car stood on the way, from the accurate points of a trip in order. Not its two ends. */
export function stopsOf(points: readonly RoutePoint[]): TripStop[] {
  const timed = points.filter((p): p is RoutePoint & { time: number } => p.time !== undefined);
  const stops: TripStop[] = [];
  for (let i = 0; i < timed.length; i++) {
    let last = i;
    while (last + 1 < timed.length && distanceKm(timed[i], timed[last + 1]) <= SAME_PLACE_KM) last++;
    if (last === timed.length - 1) break; // the arrival
    const next = timed[last + 1];
    const gap = next.time - timed[last].time;
    const stood =
      gap >= GAP_MS && distanceKm(timed[last], next) / (gap / 3_600_000) < CRAWLING_KMH;
    const until = stood ? next.time : timed[last].time;
    if (until - timed[i].time < STOP_MS) continue;
    const { latitude, longitude } = timed[last];
    stops.push({ latitude, longitude, from: timed[i].time, until });
    i = last;
  }
  return stops;
}
