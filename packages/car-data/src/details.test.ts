import { describe, expect, it } from 'vitest';
import { carDetails, type CarVersion } from './index';

/** A WLTP car from 2021, with the parts that matter to a test replaced. */
function version(changes: Partial<CarVersion>): CarVersion {
  return {
    make: 'Fiat',
    model: 'Egea Sedan',
    engine: '1.4 Fire',
    powerHp: 95,
    gearbox: 'MANUAL',
    yearFrom: 2021,
    yearTo: null,
    tankLitres: 50,
    combinedLow: 6,
    combinedHigh: 6,
    testCycle: 'WLTP',
    ...changes,
  };
}

describe('carDetails', () => {
  it('gives the tank size and the middle WLTP figure raised by 20%', () => {
    const car = version({ tankLitres: 49.7, combinedLow: 6.4, combinedHigh: 6.5 });
    expect(carDetails(car)).toEqual({ tankLitres: 49.7, averageConsumption: 7.7 });
  });

  it('raises NEDC figures from 2012 or later by 40%', () => {
    const car = version({ testCycle: 'NEDC', combinedLow: 4.7, combinedHigh: 4.7 });
    expect(carDetails({ ...car, yearFrom: 2021 }).averageConsumption).toBe(6.6);
    expect(carDetails({ ...car, yearFrom: 2012 }).averageConsumption).toBe(6.6);
  });

  it('raises NEDC figures from 2005 to 2011 by 25%', () => {
    const car = version({ testCycle: 'NEDC', combinedLow: 4.5, combinedHigh: 4.6 });
    expect(carDetails({ ...car, yearFrom: 2008 }).averageConsumption).toBe(5.7);
    expect(carDetails({ ...car, yearFrom: 2005 }).averageConsumption).toBe(5.7);
    expect(carDetails({ ...car, yearFrom: 2011 }).averageConsumption).toBe(5.7);
  });

  it('raises NEDC figures from before 2005 by 10%', () => {
    const car = version({ testCycle: 'NEDC', combinedLow: 7, combinedHigh: 7 });
    expect(carDetails({ ...car, yearFrom: 2004 }).averageConsumption).toBe(7.7);
    expect(carDetails({ ...car, yearFrom: 1998 }).averageConsumption).toBe(7.7);
  });

  it('raises an unstated test from 2019 or later like WLTP', () => {
    const car = version({ testCycle: 'unknown', combinedLow: 6, combinedHigh: 6 });
    expect(carDetails({ ...car, yearFrom: 2019 }).averageConsumption).toBe(7.2);
  });

  it('raises an unstated test from before 2019 like NEDC', () => {
    const car = version({ testCycle: 'unknown', combinedLow: 6, combinedHigh: 6 });
    expect(carDetails({ ...car, yearFrom: 2018 }).averageConsumption).toBe(8.4);
    expect(carDetails({ ...car, yearFrom: 2012 }).averageConsumption).toBe(8.4);
    expect(carDetails({ ...car, yearFrom: 2011 }).averageConsumption).toBe(7.5);
    expect(carDetails({ ...car, yearFrom: 2005 }).averageConsumption).toBe(7.5);
    expect(carDetails({ ...car, yearFrom: 2004 }).averageConsumption).toBe(6.6);
  });

  it('raises WLTP figures by 20% whatever the year', () => {
    const car = version({ testCycle: 'WLTP', combinedLow: 6, combinedHigh: 6 });
    expect(carDetails({ ...car, yearFrom: 2004 }).averageConsumption).toBe(7.2);
    expect(carDetails({ ...car, yearFrom: 2018 }).averageConsumption).toBe(7.2);
    expect(carDetails({ ...car, yearFrom: null }).averageConsumption).toBe(7.2);
  });

  it('treats a version without a start year as a current one', () => {
    const car = version({ yearFrom: null, combinedLow: 6, combinedHigh: 6 });
    expect(carDetails({ ...car, testCycle: 'NEDC' }).averageConsumption).toBe(8.4);
    expect(carDetails({ ...car, testCycle: 'unknown' }).averageConsumption).toBe(7.2);
  });

  it('rounds exact halves up', () => {
    const nedc = version({ testCycle: 'NEDC' });
    // 4.25 x 1.4 = 5.95
    const from2021 = { ...nedc, yearFrom: 2021, combinedLow: 4.2, combinedHigh: 4.3 };
    expect(carDetails(from2021).averageConsumption).toBe(6);
    // 4.2 x 1.25 = 5.25
    const from2008 = { ...nedc, yearFrom: 2008, combinedLow: 4.1, combinedHigh: 4.3 };
    expect(carDetails(from2008).averageConsumption).toBe(5.3);
    // 4.5 x 1.1 = 4.95
    const from2004 = { ...nedc, yearFrom: 2004, combinedLow: 4.5, combinedHigh: 4.5 };
    expect(carDetails(from2004).averageConsumption).toBe(5);
  });
});
