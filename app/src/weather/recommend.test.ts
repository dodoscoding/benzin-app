import { describe, expect, it } from 'vitest';
import type { Day, Measurement } from './advice';
import { recommend, usualPressures } from './recommend';

const SUMMER = new Date(2026, 6, 1).getTime();
const WINTER = new Date(2026, 11, 26).getTime();
const day = (min: number): Day => ({ min, max: min + 10, rain: 0, snow: 0, gusts: 0 });
const usual = { front: 2.3, rear: 2.2 };
const label = { front: 2.5, rear: 2.8, unit: 'bar' as const };

describe('the usual pressures', () => {
  it('go by the kind of car', () => {
    expect(usualPressures('Golf Volkswagen Golf', 'hatchback')).toEqual(usual);
    expect(usualPressures('Aile Toyota Noah', 'suv')).toEqual({ front: 2.4, rear: 2.4 });
    expect(usualPressures('Suzuki Jimny', 'suv')).toEqual({ front: 1.6, rear: 1.8 });
  });

  it('are left out where no guess is safe', () => {
    for (const name of ['Toyota Hilux', 'Nissan Leaf', 'Volkswagen ID.4', 'Ford F-150'])
      expect(usualPressures(name, 'suv')).toBeNull();
  });
});

describe('the recommendation', () => {
  it('starts from the usual value and says that it is an estimate', () => {
    const mild = { temperature: 20, days: [day(15)] };
    expect(recommend({}, usual, mild, SUMMER)).toEqual({
      ...usual,
      unit: 'bar',
      estimated: true,
      because: undefined,
    });
  });

  it('gives way to the label', () => {
    const mild = { temperature: 20, days: [day(15)] };
    expect(recommend({ label }, usual, mild, SUMMER)).toMatchObject({
      front: 2.5,
      rear: 2.8,
      estimated: false,
    });
    expect(recommend({}, null, mild, SUMMER)).toBeNull();
  });

  it('adds a tenth before cold nights, and never takes off in the heat', () => {
    const cold = recommend({}, usual, { temperature: 16, days: [day(12), day(4)] }, WINTER)!;
    expect(cold.front).toBeCloseTo(2.4);
    expect(cold.because).toMatch(/4°’ye düşecek, bu yüzden 0,1 bar eklendi/);
    // It is that cold already, so the tyres are filled at that temperature.
    expect(recommend({}, usual, { temperature: 5, days: [day(3)] }, WINTER)!.front).toBe(2.3);
    expect(recommend({}, usual, { temperature: 40, days: [day(26)] }, SUMMER)!.front).toBe(2.3);
  });

  it('goes by the season without a forecast', () => {
    expect(recommend({}, usual, undefined, WINTER)!.rear).toBeCloseTo(2.3);
    expect(recommend({}, usual, undefined, SUMMER)!.rear).toBe(2.2);
  });

  it('speaks in the unit of the measurement', () => {
    const measured = { unit: 'kPa' } as Measurement;
    expect(recommend({ measured }, usual, undefined, WINTER)).toMatchObject({ unit: 'kPa' });
    expect(recommend({ measured }, usual, undefined, WINTER)!.because).toMatch(/10 kPa/);
  });
});
