import { distanceKm, type Position } from '../tracking/trip';
import { stations } from './stations';

const M_PER_DEGREE = 111_000; // of latitude, rounded down so that the cut-off never skips a nearer station

export type NearestStation = Position & { distanceM: number };

/** The station closest to a point, however far away it is. Null only for an empty list. */
export function nearestStation(
  point: Position,
  list: readonly (readonly [latitude: number, longitude: number])[] = stations,
): NearestStation | null {
  let nearest: NearestStation | null = null;
  for (const [latitude, longitude] of list) {
    const northSouthM = Math.abs(latitude - point.latitude) * M_PER_DEGREE;
    if (nearest && northSouthM >= nearest.distanceM) continue;
    const distanceM = distanceKm(point, { latitude, longitude }) * 1000;
    if (!nearest || distanceM < nearest.distanceM) nearest = { latitude, longitude, distanceM };
  }
  return nearest;
}
