import { CITY_SHARE, HIGHWAY_KMH, HIGHWAY_SHARE } from './constants';
import type {
  Consumption,
  Correction,
  Estimate,
  FillUp,
  FuelHistory,
  LevelReading,
  PumpError,
  Trip,
} from './types';

type Entry = ({ kind: 'fillUp' } & FillUp) | ({ kind: 'levelReading' } & LevelReading);

/** The part of a trip driven between two moments, assuming a constant speed. */
function kmBetween(trip: Trip, from: number, to: number): number {
  const overlap = Math.min(trip.endedAt, to) - Math.max(trip.startedAt, from);
  return overlap <= 0 ? 0 : (trip.distanceKm * overlap) / (trip.endedAt - trip.startedAt);
}

/** The litres one trip used, which is none for a trip in another car. */
export function tripFuel(trip: Trip, consumption: Consumption): number {
  if (trip.notMyCar) return 0;
  const isHighway = trip.averageMovingKmh >= HIGHWAY_KMH;
  return (trip.distanceKm * (isHighway ? consumption.highway : consumption.city)) / 100;
}

/** Calculates the fuel left now from everything that happened to the car. */
export function estimate({ car, trips, fillUps, levelReadings }: FuelHistory): Estimate {
  // The sort is stable, so this is also the order for entries at the same moment.
  const entries: Entry[] = [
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
    for (const trip of trips) {
      if (litres === null) break;
      const part = { ...trip, distanceKm: kmBetween(trip, since, time) };
      litres = Math.max(0, litres - tripFuel(part, consumption));
    }
    since = time;
  };

  for (const entry of entries) {
    driveUntil(entry.time);
    if (entry.kind === 'levelReading') {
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

  return { fuel: litres === null ? null : { litres }, consumption, lastCorrection, pumpErrors };
}
