import type { Drive } from './trips';

export function rangeDisplay(km: number) {
  const low = km < 100;
  const rounded = Math.round(km / 10) * 10;
  return { low, km: low && rounded === 100 ? Math.floor(km) : rounded };
}

export function latestTrip(trips: readonly Drive[]) {
  let latest: Drive | undefined;
  for (const trip of trips) {
    if (!trip.excluded && (!latest || trip.startedAt > latest.startedAt)) latest = trip;
  }
  return latest;
}
