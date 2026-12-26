import { expect, it } from 'vitest';
import { levelAt, levelName, stepLevel } from './level';

it('steps the level gauge through nine positions, from "Boş" to "Dolu"', () => {
  const names = [levelName(0)];
  for (let level = 0; level < 1;) names.push(levelName((level = stepLevel(level, 1))));
  expect(names).toEqual(['Boş', '1/8', '1/4', '3/8', '1/2', '5/8', '3/4', '7/8', 'Dolu']);
  expect(stepLevel(1, -1)).toBe(0.875);
});

it('stays at both ends of the level gauge', () => {
  expect(stepLevel(0, -1)).toBe(0);
  expect(stepLevel(1, 1)).toBe(1);
});

it('has no level chosen until the first step, which starts in the middle', () => {
  expect(levelName(null)).toBe('Seçilmedi');
  expect(stepLevel(null, 1)).toBe(0.5);
  expect(stepLevel(null, -1)).toBe(0.5);
});

it('sets the level gauge to the position nearest to the finger', () => {
  expect([0, 18, 22, 160, 310, 320].map((x) => levelAt(x, 320))).toEqual([0, 0, 0.125, 0.5, 1, 1]);
  expect(levelAt(-40, 320)).toBe(0);
  expect(levelAt(500, 320)).toBe(1);
});
