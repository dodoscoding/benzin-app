import { LOW_FUEL_KM, RANGE_STEP_KM, RECENT_TRIPS } from './constants';
import { cityMix } from './trip';
import type { Consumption, Fuel, Trip } from './types';

/** How far the car can go on the fuel left. */
export function fuelLeft({ litres, margin, tankLitres, consumption, doubt, trips }: {
  litres: number;
  margin: number; // litres the level could be off by
  tankLitres: number;
  consumption: Consumption;
  doubt: number; // share the consumption could be off by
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
    lowest: (lowest / (mixed * (1 + doubt))) * 100,
    highest: (highest / (mixed * (1 - doubt))) * 100,
  };
  return { litres, lowest, highest, rangeKm, span, lowFuel: rangeKm < LOW_FUEL_KM };
}
