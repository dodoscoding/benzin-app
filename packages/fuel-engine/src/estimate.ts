import {
  CITY_SHARE,
  CONSUMPTION_DOUBT,
  FULL_FILL_UP_MARGIN,
  HIGHWAY_SHARE,
  LEVEL_READING_MARGIN,
} from './constants';
import { checkOdometer, type OdometerCheck } from './odometer';
import { fuelLeft } from './range';
import { isHighway, kmBetween } from './trip';
import type {
  Consumption,
  Correction,
  Estimate,
  FillUp,
  FuelHistory,
  LevelReading,
  PumpError,
  Trip,
  Warning,
} from './types';

type Entry =
  | ({ kind: 'odometerCheck' } & OdometerCheck)
  | ({ kind: 'fillUp' } & FillUp)
  | ({ kind: 'levelReading' } & LevelReading);

/** The litres one trip used, which is none for a trip in another car. */
export function tripFuel(trip: Trip, consumption: Consumption): number {
  if (trip.notMyCar) return 0;
  return (trip.distanceKm * (isHighway(trip) ? consumption.highway : consumption.city)) / 100;
}

/** Calculates the fuel left now from everything that happened to the car. */
export function estimate(history: FuelHistory): Estimate {
  const { car, trips, fillUps, odometerReadings, levelReadings } = history;
  const checks = checkOdometer(odometerReadings, trips);
  const driven = [...trips, ...checks.flatMap((check) => check.missing)];
  const warnings: Warning[] = checks.at(-1)?.otherCar ? [{ kind: 'otherCar' }] : [];
  // The sort is stable, so this is also the order for entries at the same moment.
  const entries: Entry[] = [
    ...checks.map((check) => ({ kind: 'odometerCheck' as const, ...check })),
    ...fillUps.map((fillUp) => ({ kind: 'fillUp' as const, ...fillUp })),
    ...levelReadings.map((reading) => ({ kind: 'levelReading' as const, ...reading })),
  ].sort((a, b) => a.time - b.time);
  const consumption: Consumption = {
    city: car.averageConsumption * CITY_SHARE,
    highway: car.averageConsumption * HIGHWAY_SHARE,
  };
  const pumpErrors: PumpError[] = [];
  let lastCorrection: Correction | null = null;
  let litres: number | null = null;
  let margin = 0;
  let usedSince = 0; // litres since the margin was last set
  let since = -Infinity;

  const driveUntil = (time: number) => {
    for (const trip of driven) {
      if (litres === null) break;
      const part = { ...trip, distanceKm: kmBetween(trip, since, time) };
      const used = tripFuel(part, consumption);
      litres = Math.max(0, litres - used);
      usedSince += used;
    }
    since = time;
  };

  for (const entry of entries) {
    driveUntil(entry.time);
    if (entry.kind === 'odometerCheck') {
      if (litres !== null && !entry.otherCar) {
        lastCorrection = { time: entry.time, kind: 'odometerReading' };
      }
    } else if (entry.kind === 'levelReading') {
      litres = entry.level * car.tankLitres;
      margin = LEVEL_READING_MARGIN * car.tankLitres;
      usedSince = 0;
      lastCorrection = { time: entry.time, kind: 'levelReading' };
    } else if (entry.full) {
      if (litres !== null) {
        const error = Math.abs(litres + entry.litres - car.tankLitres) / car.tankLitres;
        pumpErrors.push({ time: entry.time, error });
      }
      litres = car.tankLitres;
      margin = FULL_FILL_UP_MARGIN * car.tankLitres;
      usedSince = 0;
      lastCorrection = { time: entry.time, kind: 'fullFillUp' };
    } else if (litres !== null) {
      litres = Math.min(car.tankLitres, litres + entry.litres);
    }
  }
  driveUntil(Infinity);

  margin += CONSUMPTION_DOUBT * usedSince;
  const { tankLitres } = car;
  const fuel =
    litres === null ? null : fuelLeft({ litres, margin, tankLitres, consumption, trips });
  return { fuel, consumption, lastCorrection, pumpErrors, warnings };
}
