import {
  distanceKm,
  hasDriving,
  isDriving,
  isAccurate,
  type Position,
  type TripPoint,
} from '../tracking/trip';
import { AT_PUMP_M, AT_STATION_M, LEFT_STATION_M, QUICK_STOP_MS, SLOW_MPS } from './limits';
import type { NearestStation } from './nearestStation';

/** Finds the station closest to a point, however far away it is. */
export type StationLookup = (point: Position) => NearestStation | null;

/** The place is that of the station. */
export type Stop = Position & { stoppedAt: number };

export const hasLeft = (point: Position, station: Position) =>
  distanceKm(point, station) * 1000 > LEFT_STATION_M;

/** The station where the car is slow at this point, or null. A negative speed is unknown, not slow. */
export function slowAtStation(point: TripPoint, lookup: StationLookup): NearestStation | null {
  if (point.speed < 0 || point.speed >= SLOW_MPS) return null;
  const station = lookup(point);
  return station && station.distanceM <= AT_STATION_M ? station : null;
}

/**
 * Whether the car stood at the pump long enough for a quick fill-up. A phone that lies still reports
 * no points, so the time until the next one counts, unless that one is so far on that points are missing.
 */
export function stoodAtPump(points: readonly TripPoint[], station: Position): boolean {
  let since: number | null = null;
  let last: TripPoint | null = null;
  for (const p of points) {
    if (!isAccurate(p)) continue;
    const near = distanceKm(p, station) * 1000 <= AT_PUMP_M;
    if (since !== null && last) {
      const follows = distanceKm(last, p) * 1000 <= AT_STATION_M;
      if ((near || follows ? p.time : last.time) - since >= QUICK_STOP_MS) return true;
    }
    if (!near) since = null;
    else since ??= p.time;
    last = p;
  }
  return false;
}

/**
 * The stop that the recording began in, because iOS woke the app late: the phone was already away
 * from where the car was `parked`, stood at the pump, and drove off from there. Null for any other
 * beginning. Takes the points of a trip that has just shown driving.
 */
export function stopAtStart(
  tripPoints: TripPoint[],
  parked: Position | null,
  lookup: StationLookup,
): Stop | null {
  const points = tripPoints.filter(isAccurate);
  const before = points.slice(0, points.findIndex(isDriving) + 1);
  if (!parked || before.length < 2) return null;
  const first = before.findIndex((p) => slowAtStation(p, lookup));
  if (first < 0) return null;
  const { latitude, longitude } = lookup(before[first])!;
  const station = { latitude, longitude };
  const drivesOff = before[before.length - 1];
  if (!hasLeft(parked, station) || hasLeft(drivesOff, station)) return null;
  if (!stoodAtPump(before, station)) return null;
  return { stoppedAt: before[first].time, ...station };
}

/**
 * The stop to ask about now that this point was recorded: the one the car is still at, or one it
 * has left since if this point shows it for the first time. Takes all points of the trip in order of
 * time, because they can arrive in another one.
 */
export function stopShownBy(
  point: TripPoint,
  tripPoints: TripPoint[],
  lookup: StationLookup,
): (Stop & { leftAt?: number }) | null {
  const points = tripPoints.filter(isAccurate);
  let stop: Stop | null = null;
  let slowPoints: TripPoint[] = [];
  for (const [i, p] of points.entries()) {
    if (stop && hasLeft(p, stop)) {
      if (slowPoints.length === 1 && slowPoints[0].id === point.id) {
        return { ...stop, leftAt: p.time };
      }
      stop = null;
      slowPoints = [];
    }
    const station = slowAtStation(p, lookup);
    if (!station) continue;
    if (!stop && hasDriving(points.slice(0, i + 1))) {
      stop = { stoppedAt: p.time, latitude: station.latitude, longitude: station.longitude };
    }
    if (stop) slowPoints.push(p);
  }
  // Points from before the clock was corrected backwards come last, and so does their stop.
  return slowPoints.some(({ id }) => id === point.id) ? stop : null;
}
