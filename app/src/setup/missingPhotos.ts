import { localOrder } from '../garage/browse';
import catalog from '../garage/catalog.json';
import popular from '../garage/popular.json';
import { allModels, enginesOf, NEAR_YEARS, pictureFor } from './carFinder';

/** Older cars keep the drawing. */
const FIRST_YEAR = 2005;
/** Most cars on the road in Cyprus are from around this year, so photos near it come first. */
const COMMON_YEAR = 2014;
/**
 * The last year of models that ended. The fuel list has no end for them, and a photo of a later year
 * would be of a car that was never made. The last three go on as Yaris, Mazda 2 and Mazda 3.
 */
const LAST_YEARS: Record<string, number> = {
  'Toyota Auris': 2019,
  'Toyota Avensis': 2018,
  'Ford Focus': 2025,
  'Mazda 6': 2025,
  'Toyota Vitz': 2020,
  'Mazda Demio': 2019,
  'Mazda Axela': 2019,
};

export type MissingPhoto = { name: string; year: number; kktc: boolean };

/** The fewest years whose photos would cover all of these, each used for NEAR_YEARS around it. */
export function yearsToAsk(years: number[]): number[] {
  const asked: number[] = [];
  for (const year of [...years].sort((a, b) => a - b)) {
    const last = asked.at(-1);
    if (last !== undefined && year - last <= NEAR_YEARS) continue;
    // The latest of the years that still covers this one.
    asked.push(Math.max(...years.filter((y) => y >= year && y - year <= NEAR_YEARS)));
  }
  return asked;
}

/** The photos that setup lacks, the cars most seen in Cyprus first. Only for scripts: it is slow. */
export function missingPhotos(now = new Date().getFullYear()): MissingPhoto[] {
  const local = new Set([
    ...localOrder,
    ...catalog.filter((car) => car.kktc).map((car) => car.name),
    ...popular.filter((car) => car.kktc).map(({ make, model }) => `${make} ${model}`),
  ]);
  const missing: (MissingPhoto & { group: number })[] = [];
  for (const { name, common } of allModels()) {
    const years: number[] = [];
    for (let year = FIRST_YEAR; year <= Math.min(now, LAST_YEARS[name] ?? now); year++)
      if (!pictureFor(name, year).use && enginesOf(name, year).length) years.push(year);
    const kktc = local.has(name);
    const group = localOrder.includes(name) ? 0 : kktc ? 1 : common ? 2 : 3;
    for (const year of yearsToAsk(years)) missing.push({ name, year, kktc, group });
  }
  return missing
    .sort(
      (a, b) =>
        a.group - b.group || Math.abs(a.year - COMMON_YEAR) - Math.abs(b.year - COMMON_YEAR),
    )
    .map(({ name, year, kktc }) => ({ name, year, kktc }));
}
