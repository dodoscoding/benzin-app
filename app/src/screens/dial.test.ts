import { it, expect } from 'vitest';
import type { Fuel } from 'fuel-engine';
import { dialLevels, glide, glideMs, dialPlaces } from './dial';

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
  const { solid, faded, mark } = dialPlaces(dialLevels(fuel(lowest, litres, highest), 50)!);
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
  const { mark } = dialPlaces(dialLevels(fuel(20, 25, 30), 50)!);
  // At half a tank the mark stands upright, across a stroke from y 13.8 to 26.8.
  expect(mark.x1).toBeCloseTo(mark.x2);
  expect(Math.min(mark.y1, mark.y2)).toBeLessThan(13.8);
  expect(Math.max(mark.y1, mark.y2)).toBeGreaterThan(26.8);
});
it('places nothing when the level is unknown', () => {
  expect(dialLevels(null, 50)).toBeNull();
});

const from = { lowest: 0.2, level: 0.3, highest: 0.4 };
const to = { lowest: 0.6, level: 0.8, highest: 1 };
it('starts a glide where the dial is', () => {
  expect(glide(from, to, 0)).toEqual(from);
});
it('ends exactly at the new levels and then stays', () => {
  // The same object, which tells the dial to stop redrawing.
  expect(glide(from, to, glideMs)).toBe(to);
  expect(glide(from, to, glideMs * 3)).toBe(to);
});
it('moves the arcs and the mark together, slowing as they arrive', () => {
  // Halfway through, seven eighths of the way there.
  expect(glide(from, to, glideMs / 2)).toEqual(
    close({ lowest: 0.55, level: 0.738, highest: 0.925 }),
  );
});
it('moves down too', () => {
  expect(glide(to, from, glideMs / 2)).toEqual(
    close({ lowest: 0.25, level: 0.363, highest: 0.475 }),
  );
});
it('does not move when the dial is already in place', () => {
  const same = { ...to };
  expect(glide(to, same, 0)).toBe(same);
});
