import { HIGHWAY_KMH } from './constants';
import type { Trip } from './types';

export function isHighway(trip: Trip): boolean {
  return trip.averageMovingKmh >= HIGHWAY_KMH;
}
