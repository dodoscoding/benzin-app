import { CITY_SHARE, HIGHWAY_SHARE } from './constants';
import { checkOdometer, type OdometerCheck } from './odometer';
import { isHighway, kmBetween } from './trips';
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
  let since = -Infinity;

  const driveUntil = (time: number) => {
    for (const trip of driven) {
      if (litres === null) break;
      const part = { ...trip, distanceKm: kmBetween(trip, since, time) };
      litres = Math.max(0, litres - tripFuel(part, consumption));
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
      lastCorrection = { time: entry.time, kind: 'levelReading' };
    } else if (entry.full) {
      if (litres !== null) {
        const error = Math.abs(litres + entry.litres - car.tankLitres) / car.tankLitres;
        pumpErrors.push({ time: entry.time, error });
      }
      litres = car.tankLitres;
      lastCorrection = { time: entry.time, kind: 'fullFillUp' };
    } else if (litres !== null) {
      litres = Math.min(car.tankLitres, litres + entry.litres);
    }
  }
  driveUntil(Infinity);

  return { fuel: litres === null ? null : { litres }, consumption, lastCorrection, pumpErrors, warnings };
}
