import { it, expect } from 'vitest';
import type { Estimate } from 'fuel-engine';
import { fuelPageData, fuelDate, tankPercent } from './fuelPage';

const now = new Date(2026, 11, 22, 12).getTime();
const estimate: Estimate = {
  fuel: {
    litres: 34,
    lowest: 31.4,
    highest: 36.6,
    rangeKm: 470,
    span: { lowest: 436.1, highest: 507.9 },
    lowFuel: false,
  },
  consumption: { city: 8.4, highway: 6 },
  lastCorrection: { time: now, kind: 'fullFillUp' },
  pumpErrors: [],
  warnings: [],
};
it('uses the supplied span and consumption independently of the tank readings', () => {
  expect(fuelPageData(estimate, [], now)).toMatchObject({
    span: '436–508 km',
    city: '8,4 L/100 km',
    highway: '6,0 L/100 km',
    correction: 'Bugün',
  });
  const changed = {
    ...estimate,
    consumption: { city: 9.2, highway: 5.5 },
    fuel: { ...estimate.fuel!, span: { lowest: 300, highest: 610 } },
  };
  expect(fuelPageData(changed, [], now)).toMatchObject({
    span: '300–610 km',
    city: '9,2 L/100 km',
    highway: '5,5 L/100 km',
  });
});
it('distinguishes unknown fuel from an empty tank', () => {
  expect(fuelPageData({ ...estimate, fuel: null, lastCorrection: null }, [], now)).toMatchObject({
    span: null,
    correction: 'Henüz yok',
    fills: [],
  });
  expect(
    fuelPageData(
      {
        ...estimate,
        fuel: {
          ...estimate.fuel!,
          litres: 0,
          rangeKm: 0,
          lowFuel: true,
          span: { lowest: 0, highest: 33 },
        },
      },
      [],
      now,
    ).span,
  ).toBe('0–33 km');
});
it('keeps backdated and partial fills in order without changing the correction', () => {
  const older = { time: now - 86400000, full: true, litres: 35 };
  const newer = { time: now, full: false, litres: 5 };
  const source = [older, newer];
  const result = fuelPageData(
    {
      ...estimate,
      lastCorrection: { time: new Date(2026, 11, 20).getTime(), kind: 'fullFillUp' },
    },
    source,
    now,
  );
  expect(result.fills).toEqual([newer, older]);
  expect(source).toEqual([older, newer]);
  expect(result.correction).toBe('20 Aralık');
  expect(fuelDate(new Date(2025, 11, 20).getTime(), now)).toBe('20 Aralık 2025');
});
it('explains the warnings, with the measured consumption when there is one', () => {
  const texts = (...warnings: Estimate['warnings']) =>
    fuelPageData({ ...estimate, warnings }, [], now).warnings;
  expect(texts()).toEqual([]);
  expect(texts({ kind: 'otherCar' }, { kind: 'checkEntries', measuredConsumption: 14 })).toEqual([
    expect.stringContaining('Başka araçla'),
    expect.stringContaining('14,0 L/100 km'),
  ]);
  expect(texts({ kind: 'checkEntries', measuredConsumption: null })).toEqual([
    expect.stringContaining('kayıtlı yol yok'),
  ]);
});

it('rounds the tank percentage the same way everywhere, halves upwards', () => {
  // 3/8 of this tank is exactly 37.5 %, which multiplying by 100 first would round down.
  expect(tankPercent((3 / 8) * 21.2, 21.2)).toBe(38);
  expect(tankPercent(34, 50)).toBe(68);
});
