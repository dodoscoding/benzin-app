import { HIGHWAY_KMH } from './constants';
import type { Trip } from './types';

export function isHighway(trip: Trip): boolean {
  return trip.averageMovingKmh >= HIGHWAY_KMH;
}

/** The part of a trip driven between two moments, assuming a constant speed. */
export function kmBetween(trip: Trip, from: number, to: number): number {
  const overlap = Math.min(trip.endedAt, to) - Math.max(trip.startedAt, from);
  return overlap <= 0 ? 0 : (trip.distanceKm * overlap) / (trip.endedAt - trip.startedAt);
}
