/** One version of a car in the list. Two versions can differ only in engine power. */
export type CarVersion = {
  make: string;
  model: string;
  engine: string;
  powerHp: number | null; // null when unknown
  gearbox: 'MANUAL' | 'AUTOMATIC';
  yearFrom: number | null; // first model year, null when unknown
  yearTo: number | null; // last model year, null when still sold or unknown
  tankLitres: number;
  combinedLow: number; // official L/100 km, one decimal
  combinedHigh: number;
  testCycle: 'WLTP' | 'NEDC' | 'unknown';
};

/** What setup fills in, named like the engine's car input. */
export type CarDetails = {
  tankLitres: number;
  averageConsumption: number; // L/100 km
};

/** How much the official figure is raised to match real driving, in percent. */
function raisePercent({ testCycle, yearFrom }: CarVersion): number {
  const year = yearFrom ?? Infinity; // the undated versions in the list are current ones
  if (testCycle === 'WLTP' || (testCycle === 'unknown' && year >= 2019)) return 20;
  if (year < 2005) return 10;
  return year < 2012 ? 25 : 40;
}

/** Turns a chosen version into the values setup fills in. */
export function carDetails(version: CarVersion): CarDetails {
  // Counted in whole tenths, so that exact halves round up instead of drifting.
  const lowPlusHigh = Math.round(version.combinedLow * 10) + Math.round(version.combinedHigh * 10);
  const tenths = Math.round((lowPlusHigh * (100 + raisePercent(version))) / 200);
  return { tankLitres: version.tankLitres, averageConsumption: tenths / 10 };
}
