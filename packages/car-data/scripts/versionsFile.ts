import type { CarVersion } from '../src/details';

/** Splits CSV text into one record per row. Fields may be quoted, but not span lines. */
function parseCsv(csv: string): Record<string, string>[] {
  const [header, ...rows] = csv
    .trim()
    .split(/\r?\n/)
    .map((line) =>
      Array.from(line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^",]*))/g), ([, quoted, plain]) =>
        quoted === undefined ? plain : quoted.replaceAll('""', '"'),
      ),
    );
  return rows.map((row, i) => {
    if (row.length !== header.length) {
      throw new Error(`Line ${i + 2} has ${row.length} fields instead of ${header.length}`);
    }
    return Object.fromEntries(header.map((name, column) => [name, row[column]]));
  });
}

const numberOrNull = (text: string) => (text === '' ? null : Number(text));

/** The contents of src/versions.ts for the car list. LPG versions are left out. */
export function versionsFile(csv: string): string {
  const versions = parseCsv(csv)
    .filter((row) => row.fuel !== 'LPG')
    .map(
      (row): CarVersion => ({
        make: row.make,
        model: row.model,
        engine: row.engine,
        powerHp: numberOrNull(row.powerHp),
        // The type check of the generated file rejects any other gearbox or test.
        gearbox: row.gearbox as CarVersion['gearbox'],
        yearFrom: numberOrNull(row.yearFrom),
        yearTo: numberOrNull(row.yearTo),
        tankLitres: Number(row.tankLitres),
        combinedLow: Number(row.combinedLow),
        combinedHigh: Number(row.combinedHigh),
        testCycle: row.testCycle as CarVersion['testCycle'],
      }),
    );
  return [
    '// Generated from data/turkish-cars.csv by "npm run generate -w car-data". Do not edit.',
    "import type { CarVersion } from './details';",
    '',
    'export const carVersions: CarVersion[] = [',
    ...versions.map((version) => `  ${JSON.stringify(version)},`),
    '];',
    '',
  ].join('\n');
}
