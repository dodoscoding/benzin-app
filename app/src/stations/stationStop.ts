import {
  distanceKm,
  hasDriving,
  isAccurate,
  type Position,
  type TripPoint,
} from '../tracking/trip';
import { AT_STATION_M, LEFT_STATION_M, SLOW_MPS } from './limits';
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
