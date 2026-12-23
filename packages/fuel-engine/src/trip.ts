import { DEFAULT_CITY_MIX, HIGHWAY_KMH } from './constants';
import type { Consumption, Trip } from './types';

export function tripKind(trip: Trip): keyof Consumption {
  return trip.averageMovingKmh >= HIGHWAY_KMH ? 'highway' : 'city';
}

/** The litres one trip used, which is none for a trip in another car. */
export function tripFuel(trip: Trip, consumption: Consumption): number {
  if (trip.notMyCar) return 0;
  return (trip.distanceKm * consumption[tripKind(trip)]) / 100;
}

/** The part of a trip driven between two moments, assuming a constant speed. */
export function kmBetween(trip: Trip, from: number, to: number): number {
  const overlap = Math.min(trip.endedAt, to) - Math.max(trip.startedAt, from);
  return overlap <= 0 ? 0 : (trip.distanceKm * overlap) / (trip.endedAt - trip.startedAt);
}

/** The city share of the distance driven. */
export function cityMix(trips: readonly Trip[]): number {
  let city = 0;
  let total = 0;
  for (const trip of trips) {
    total += trip.distanceKm;
    if (tripKind(trip) === 'city') city += trip.distanceKm;
  }
  return total === 0 ? DEFAULT_CITY_MIX : city / total;
}
