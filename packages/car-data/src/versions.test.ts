import { describe, expect, it } from 'vitest';
import csv from '../../../data/turkish-cars.csv?raw';
import { versionsFile } from '../scripts/versionsFile';
import { carDetails, carVersions } from './index';
import committed from './versions.ts?raw';

describe('carVersions', () => {
  it('matches data/turkish-cars.csv (if not: npm run generate -w car-data)', () => {
    expect(committed).toBe(versionsFile(csv));
  });

  it('holds the 150 versions that do not run on LPG', () => {
    expect(carVersions).toHaveLength(150);
    expect(carVersions.filter((car) => /lpg/i.test(car.engine))).toEqual([]);
  });

  it('has no duplicate versions', () => {
    const names = carVersions.map((car) =>
      [car.make, car.model, car.engine, car.powerHp, car.gearbox, car.yearFrom, car.yearTo].join(),
    );
    expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);
  });

  it('names every version', () => {
    expect(carVersions.filter((car) => !car.make || !car.model || !car.engine)).toEqual([]);
  });

  it('has plausible years, and keeps the 12 versions without a start year', () => {
    const undated = carVersions.filter((car) => car.yearFrom === null);
    expect(undated).toHaveLength(12);
    const wrong = carVersions.filter(
      ({ yearFrom, yearTo }) =>
        (yearFrom !== null && (yearFrom < 1990 || yearFrom > 2030)) ||
        (yearTo !== null && (yearTo < (yearFrom ?? 1990) || yearTo > 2030)),
    );
    expect(wrong).toEqual([]);
  });

  it('has a plausible tank size in every version', () => {
    const wrong = carVersions.filter((car) => !(car.tankLitres >= 35 && car.tankLitres <= 80));
    expect(wrong).toEqual([]);
  });

  it('has plausible consumption in every version', () => {
    const wrong = carVersions.filter((car) => {
      const { combinedLow: low, combinedHigh: high } = car;
      const filledIn = carDetails(car).averageConsumption;
      const oneDecimal = [low, high].every((figure) => /^\d+(\.\d)?$/.test(String(figure)));
      const plausible = low >= 3 && high >= low && high - low <= 1 && high <= 12;
      return !(oneDecimal && plausible && filledIn > high && filledIn <= 15);
    });
    expect(wrong).toEqual([]);
  });

  it.each([
    ['Egea Sedan', '1.4 Fire', 95, 2021, 50, 7.7], // WLTP 6.4-6.5
    ['Fiorino Combi', '1.3 Multijet', 95, 2021, 45, 6.6], // NEDC 4.7
    ['Fiorino Combi', '1.3 Multijet', 75, 2008, 45, 5.7], // NEDC 4.5-4.6
    ['Clio', '1.5 Blue dCi 85', 85, 2019, 39, 4.4], // not stated, 3.6-3.7
    ['Bayon', '1.0 T-GDI', 90, null, 40, 7.6], // WLTP 6.3, manual
  ])('fills in %s %s (%i hp, from %s)', (model, engine, powerHp, yearFrom, tankLitres, average) => {
    const car = carVersions.find(
      (v) =>
        v.model === model && v.engine === engine && v.powerHp === powerHp && v.yearFrom === yearFrom,
    );
    expect(car && carDetails(car)).toEqual({ tankLitres, averageConsumption: average });
  });
});
