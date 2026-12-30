import { expect, it } from 'vitest';
import { around, firstArea, isTooFar, movesHome, wasMoved } from './editor';
import type { SavedPlace } from './visits';

const HOME = { latitude: 35.2, longitude: 33.3 };
const GYM = { latitude: 35.3, longitude: 33.4 };

it('opens close to the place, or to where the car stood last, and else on the whole island', () => {
  const change = firstArea({
    how: 'change',
    place: { ...HOME, id: 1, kind: 'home', name: null, visits: 3 },
  });
  expect(change).toMatchObject(HOME);
  expect(isTooFar(change)).toBe(false);
  const stops = [
    { ...GYM, at: 9 },
    { ...HOME, at: 5 },
  ];
  expect(firstArea({ how: 'add', stops })).toEqual(around(GYM));
  expect(isTooFar(firstArea({ how: 'add', stops: [] }))).toBe(true);
});

it('keeps the exact place while the map only settles', () => {
  expect(wasMoved(HOME, { ...HOME, latitude: HOME.latitude + 0.00002 })).toBe(false);
  expect(wasMoved(HOME, { ...HOME, latitude: HOME.latitude + 0.0002 })).toBe(true);
});

it('warns only when another home would be moved', () => {
  const saved: SavedPlace[] = [{ ...HOME, id: 1, kind: 'home', name: null }];
  expect(movesHome('home', saved, undefined)).toBe(true);
  expect(movesHome('home', saved, 1)).toBe(false);
  expect(movesHome('work', saved, undefined)).toBe(false);
  expect(movesHome('home', [], undefined)).toBe(false);
});
