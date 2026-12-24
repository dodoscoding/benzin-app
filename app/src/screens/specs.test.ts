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
