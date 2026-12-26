import { FULL_FILL_UP_MARGIN, LEVEL_READING_MARGIN } from './constants';
import { consumptionDoubt, learnFromDriving, learnFromFillUp, startLearning } from './learning';
import { checkOdometer, type OdometerCheck } from './odometer';
import { fuelLeft } from './range';
import { kmBetween, tripFuel } from './trip';
import type {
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

/** Calculates the fuel left now from everything that happened to the car. */
export function estimate(history: FuelHistory): Estimate {
  const { car, trips, fillUps, odometerReadings, levelReadings } = history;
  const checks = checkOdometer(odometerReadings, trips);
  const driven = [
    ...trips.filter((trip) => !trip.notMyCar),
    ...checks.flatMap((check) => check.missing),
  ];
  const warnings: Warning[] = checks.at(-1)?.otherCar ? [{ kind: 'otherCar' }] : [];
  // A partial fill-up at the same moment as a full one belongs to the tank that was filled.
  const partialFirst = [...fillUps].sort((a, b) => Number(a.full) - Number(b.full));
  // The sort is stable, so this is also the order for entries at the same moment.
  const entries: Entry[] = [
    ...checks.map((check) => ({ kind: 'odometerCheck' as const, ...check })),
    ...partialFirst.map((fillUp) => ({ kind: 'fillUp' as const, ...fillUp })),
    ...levelReadings.map((reading) => ({ kind: 'levelReading' as const, ...reading })),
  ].sort((a, b) => a.time - b.time);
  const learning = startLearning(car);
  const pumpErrors: PumpError[] = [];
  let lastCorrection: Correction | null = null;
  let litres: number | null = null;
  let margin = 0;
  let litresUsed = 0; // since the level was last set
  let drivenUntil = -Infinity;

  const driveUntil = (time: number) => {
    for (const trip of driven) {
      if (litres === null) break;
      const distanceKm = kmBetween(trip, drivenUntil, time);
      // Most trips are of another time, and there may be years of them.
      if (distanceKm === 0) continue;
      const part = { ...trip, distanceKm };
      const used = tripFuel(part, learning.consumption);
      litres = Math.max(0, litres - used);
      litresUsed += used;
      learnFromDriving(learning, part);
    }
    drivenUntil = time;
  };

  /** Sets the level and how far it could be off, both as a share of the tank. */
  const setLevel = (level: number, marginShare: number, correction: Correction) => {
    litres = level * car.tankLitres;
    margin = marginShare * car.tankLitres;
    litresUsed = 0;
    lastCorrection = correction;
  };

  for (const entry of entries) {
    driveUntil(entry.time);
    if (entry.kind === 'fillUp') learnFromFillUp(learning, entry, car.tankLitres);
    if (entry.kind === 'odometerCheck') {
      if (litres !== null && !entry.otherCar) {
        lastCorrection = { time: entry.time, kind: 'odometerReading' };
      }
    } else if (entry.kind === 'levelReading') {
      setLevel(entry.level, LEVEL_READING_MARGIN, { time: entry.time, kind: 'levelReading' });
    } else if (entry.full) {
      if (litres !== null) {
        const error = Math.abs(litres + entry.litres - car.tankLitres) / car.tankLitres;
        pumpErrors.push({ time: entry.time, error });
      }
      setLevel(1, FULL_FILL_UP_MARGIN, { time: entry.time, kind: 'fullFillUp' });
    } else if (litres !== null) {
      litres = Math.min(car.tankLitres, litres + entry.litres);
    }
  }
  driveUntil(Infinity);
  if (learning.warning) warnings.push(learning.warning);

  const { consumption } = learning;
  const doubt = consumptionDoubt(learning);
  margin += doubt * litresUsed;
  const { tankLitres } = car;
  const fuel =
    litres === null ? null : fuelLeft({ litres, margin, tankLitres, consumption, doubt, trips });
  return { fuel, consumption, lastCorrection, pumpErrors, warnings };
}
