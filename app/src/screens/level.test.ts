import { expect, it } from 'vitest';
import { LEVEL_STEPS, levelMark, levelName, stepLevel } from './level';

it('steps the level from "Boş" to "Dolu" by 5%', () => {
  const names = [levelName(0)];
  for (let level = 0; level < 1;) names.push(levelName((level = stepLevel(level, 1))));
  expect(names).toHaveLength(LEVEL_STEPS + 1);
  expect(names.slice(0, 3)).toEqual(['Boş', '%5', '%10']);
  expect(names.at(-1)).toBe('Dolu');
  expect(stepLevel(1, -1)).toBe(0.95);
});

it('stays at both ends', () => {
  expect(stepLevel(0, -1)).toBe(0);
  expect(stepLevel(1, 1)).toBe(1);
});

it('has no level chosen until the first step, which starts in the middle', () => {
  expect(levelName(null)).toBe('Seçilmedi');
  expect(stepLevel(null, 1)).toBe(0.5);
  expect(stepLevel(null, -1)).toBe(0.5);
});

it('names the quarters on the ruler', () => {
  expect([0, 5, 10, 15, 20].map(levelMark)).toEqual(['Boş', '¼', '½', '¾', 'Dolu']);
});
