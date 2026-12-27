import type { Car, FillUp, LevelReading, OdometerReading } from 'fuel-engine';

// What may be saved. The forms and storage share these rules, so they never disagree.

export type BodyType = 'sedan' | 'hatchback' | 'suv';
export type SavedCar = Car & { name: string; bodyType: BodyType };

type TimeProblem = 'invalidTime' | 'futureTime';
export type FillUpProblem = TimeProblem | 'invalidLitres' | 'moreThanTank';
export type OdometerProblem =
  TimeProblem | 'invalidKm' | 'differentKmAtSameTime' | 'lowerThanPrevious' | 'higherThanNext';
export type LevelProblem = TimeProblem | 'invalidLevel';
export type CarProblem = 'missingName' | 'invalidTank' | 'invalidAverage' | 'smallerThanFillUp';

/** A pump can give more than the tank size, because the filler neck holds fuel too. */
const TANK_ALLOWANCE = 1.1;
const ROUNDING = 1e-9;

/** Values outside these are probably typing mistakes, so the driver has to confirm them. */
const USUAL = { tankLitres: [20, 150], averageConsumption: [2, 30] } as const;

const fits = (litres: number, tankLitres: number) =>
  litres <= tankLitres * TANK_ALLOWANCE + ROUNDING;

function timeProblem(time: number, now: number): TimeProblem | null {
  if (!Number.isSafeInteger(time)) return 'invalidTime';
  return time > now ? 'futureTime' : null;
}

export function fillUpProblem(
  { time, litres }: FillUp,
  tankLitres: number,
  now: number,
): FillUpProblem | null {
  const problem = timeProblem(time, now);
  if (problem) return problem;
  if (!Number.isFinite(litres) || litres <= 0) return 'invalidLitres';
  return fits(litres, tankLitres) ? null : 'moreThanTank';
}

/** `others` are all other readings, in any order. */
export function odometerProblem(
  { time, km }: OdometerReading,
  others: readonly OdometerReading[],
  now: number,
): OdometerProblem | null {
  const problem = timeProblem(time, now);
  if (problem) return problem;
  if (!Number.isSafeInteger(km) || km < 0) return 'invalidKm';
  for (const other of others) {
    if (other.time === time && other.km !== km) return 'differentKmAtSameTime';
    if (other.time < time && other.km > km) return 'lowerThanPrevious';
    if (other.time > time && other.km < km) return 'higherThanNext';
  }
  return null;
}

export function levelProblem({ time, level }: LevelReading, now: number): LevelProblem | null {
  const problem = timeProblem(time, now);
  if (problem) return problem;
  return level >= 0 && level <= 1 ? null : 'invalidLevel';
}

export function carProblem(car: SavedCar, fillUps: readonly FillUp[]): CarProblem | null {
  const { name, tankLitres, averageConsumption } = car;
  if (!name.trim()) return 'missingName';
  if (!Number.isFinite(tankLitres) || tankLitres <= 0) return 'invalidTank';
  if (!Number.isFinite(averageConsumption) || averageConsumption <= 0) return 'invalidAverage';
  return fillUps.every(({ litres }) => fits(litres, tankLitres)) ? null : 'smallerThanFillUp';
}

/** The values the driver should be asked to confirm. */
export function unusualValues(car: Car): (keyof typeof USUAL)[] {
  return (['tankLitres', 'averageConsumption'] as const).filter(
    (key) => car[key] < USUAL[key][0] || car[key] > USUAL[key][1],
  );
}

/** The level read off the gauge just before a purchase. The engine lets a level win at the same moment. */
export const readingBefore = (fillUp: { time: number }, level: number) => ({
  time: fillUp.time - 1,
  level,
});
