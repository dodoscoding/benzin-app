import { it, expect } from 'vitest';
import { findSpecs, queryFor } from './specs';
it('offers both 2012 automatic coupes and the manual without including sedans', () => {
  const hits = findSpecs(queryFor('Mercedes-Benz C 180 Coupé', 2012));
  expect(hits.map((h) => [h.tank, h.average])).toEqual([
    [59, 6.1],
    [59, 6.8],
    [59, 6.4],
  ]);
  expect(findSpecs('c180 coupe 2014').map((h) => h.average)).toEqual([6.1]);
});
it('filters model years and never invents data for an unknown car', () => {
  expect(findSpecs('VW Golf 2017').length).toBeGreaterThan(0);
  expect(findSpecs('xxxunknown 2017')).toEqual([]);
  expect(findSpecs('2012')).toEqual([]);
});

it('only matches BMW series by model, never engine, year, gearbox or power', () => {
  for (const query of ['bmw 3', 'BMW3', 'BMW 3 serie', 'BMW 3 Serisi', 'bmw 3-series']) {
    const hits = findSpecs(query);
    expect(hits.length).toBeGreaterThan(10);
    expect(hits.every((x) => /^BMW 3[ -]Series/i.test(x.label))).toBe(true);
  }
  const sedan = findSpecs('BMW 3 Serie 2008 model');
  expect(sedan.some((s) => s.label.includes('E90'))).toBe(true);
  expect(findSpecs('bmw 18i 2020').some((s) => s.label.includes('F40'))).toBe(true);
  expect(findSpecs('BMW 118i 2020')).toHaveLength(4);
});
