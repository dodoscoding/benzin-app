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

/** How long the car stood between two moments. */
function standingBetween(trip: Trip, from: number, to: number): number {
  return (trip.stops ?? []).reduce(
    (ms, stop) => ms + Math.max(0, Math.min(stop.until, to) - Math.max(stop.from, from)),
    0,
  );
}

/** The part of a trip driven between two moments, assuming a constant speed while driving. */
export function kmBetween(trip: Trip, from: number, to: number): number {
  const start = Math.max(trip.startedAt, from);
  const end = Math.min(trip.endedAt, to);
  if (end <= start) return 0;
  const whole = trip.endedAt - trip.startedAt;
  const driving = whole - standingBetween(trip, trip.startedAt, trip.endedAt);
  // Stops that leave no time to drive in can't be right.
  if (driving <= 0) return (trip.distanceKm * (end - start)) / whole;
  return (trip.distanceKm * (end - start - standingBetween(trip, start, end))) / driving;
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
