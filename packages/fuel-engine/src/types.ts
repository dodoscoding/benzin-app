// Times are milliseconds since epoch, fuel is in litres and consumption in L/100 km.

export type Car = {
  tankLitres: number;
  averageConsumption: number; // the entered average
};

export type Trip = {
  startedAt: number;
  endedAt: number; // the latest point for a trip in progress
  distanceKm: number;
  averageMovingKmh: number;
  notMyCar: boolean;
};

export type FillUp = {
  time: number;
  litres: number;
  full: boolean;
};

export type LevelReading = {
  time: number;
  level: number; // 0 (empty) to 1 (full)
};

/** Everything entered or recorded for one car, in any order. */
export type FuelHistory = {
  car: Car;
  trips: readonly Trip[];
  fillUps: readonly FillUp[];
  levelReadings: readonly LevelReading[];
};

export type Consumption = {
  city: number;
  highway: number;
};

/** The latest entry that checked the estimate against the real car. */
export type Correction = {
  time: number;
  kind: 'fullFillUp' | 'levelReading';
};

/** How far the expected level was off at a full fill-up. */
export type PumpError = {
  time: number;
  error: number; // share of the tank size, 0 when exact
};

/** The fuel left and how far it goes. */
export type Fuel = {
  litres: number;
  lowest: number; // the level could be anything from here
  highest: number; // to here
  rangeKm: number; // rounded to 10 km
  span: { lowest: number; highest: number }; // km, not rounded
  lowFuel: boolean; // judged on the rounded range
};

export type Estimate = {
  fuel: Fuel | null; // null until the level is known
  consumption: Consumption;
  lastCorrection: Correction | null;
  pumpErrors: PumpError[]; // oldest first; none for a fill-up with no known level before it
};
