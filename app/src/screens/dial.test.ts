import { it, expect } from 'vitest';
import type { Fuel } from 'fuel-engine';
import { dialPlaces } from './dial';

// The prototype's arc: radius 134 from (43, 235) clockwise to (257, 235).
const arcLength = 594.1;
const fuel = (lowest: number, litres: number, highest: number): Fuel => ({
  lowest,
  litres,
  highest,
  rangeKm: 0,
  span: { lowest: 0, highest: 0 },
  lowFuel: false,
});
/** Where the arcs end as parts of the whole arc, and the point on the arc that the mark crosses. */
function places(lowest: number, litres: number, highest: number) {
  const { solid, faded, mark } = dialPlaces(fuel(lowest, litres, highest), 50)!;
  return {
    solid: solid / arcLength,
    faded: faded / arcLength,
    x: (mark.x1 + mark.x2) / 2,
    y: (mark.y1 + mark.y2) / 2,
  };
}
const close = (expected: object) =>
  Object.fromEntries(
    Object.entries(expected).map(([key, value]) => [key, expect.closeTo(value, 1)]),
  );

it('is solid to the lowest level, faded to the highest and marked at the estimate', () => {
  expect(places(20, 25, 30)).toEqual(close({ solid: 0.4, faded: 0.6, x: 150, y: 20.3 }));
});
it('has no solid part when the lowest level is empty, and still marks the estimate', () => {
  expect(places(0, 6, 15.8)).toEqual(close({ solid: 0, faded: 0.316, x: 16.9, y: 169.6 }));
});
it('marks the start of the arc when exactly empty', () => {
  expect(places(0, 0, 0)).toEqual(close({ solid: 0, faded: 0, x: 43, y: 235 }));
});
it('marks the end of the arc when exactly full', () => {
  expect(places(50, 50, 50)).toEqual(close({ solid: 1, faded: 1, x: 257, y: 235 }));
});
it('crosses the arc with the mark', () => {
  const { mark } = dialPlaces(fuel(20, 25, 30), 50)!;
  // At half a tank the mark stands upright, across a stroke from y 13.8 to 26.8.
  expect(mark.x1).toBeCloseTo(mark.x2);
  expect(Math.min(mark.y1, mark.y2)).toBeLessThan(13.8);
  expect(Math.max(mark.y1, mark.y2)).toBeGreaterThan(26.8);
});
it('places nothing when the level is unknown', () => {
  expect(dialPlaces(null, 50)).toBeNull();
});
