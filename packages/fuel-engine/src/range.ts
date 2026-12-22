import {
  CONSUMPTION_DOUBT,
  DEFAULT_CITY_MIX,
  LOW_FUEL_KM,
  RANGE_STEP_KM,
  RECENT_TRIPS,
} from './constants';
import { isHighway } from './trip';
import type { Consumption, Fuel, Trip } from './types';

/** The city share of the distance driven. */
function cityMix(trips: readonly Trip[]): number {
  let city = 0;
  let total = 0;
  for (const trip of trips) {
    total += trip.distanceKm;
    if (!isHighway(trip)) city += trip.distanceKm;
  }
  return total === 0 ? DEFAULT_CITY_MIX : city / total;
}

/** How far the car can go on the fuel left. */
export function fuelLeft({ litres, margin, tankLitres, consumption, trips }: {
  litres: number;
  margin: number; // litres the level could be off by
  tankLitres: number;
  consumption: Consumption;
  trips: readonly Trip[];
}): Fuel {
  const recent = trips
    .filter((trip) => !trip.notMyCar)
    .sort((a, b) => b.startedAt - a.startedAt)
    .slice(0, RECENT_TRIPS);
  const mix = cityMix(recent);
  const mixed = consumption.city * mix + consumption.highway * (1 - mix);
  const rangeKm = Math.round((litres / mixed) * (100 / RANGE_STEP_KM)) * RANGE_STEP_KM;
  const lowest = Math.max(0, litres - margin);
  const highest = Math.min(tankLitres, litres + margin);
  const span = {
    lowest: (lowest / (mixed * (1 + CONSUMPTION_DOUBT))) * 100,
    highest: (highest / (mixed * (1 - CONSUMPTION_DOUBT))) * 100,
  };
  return { litres, lowest, highest, rangeKm, span, lowFuel: rangeKm < LOW_FUEL_KM };
}
