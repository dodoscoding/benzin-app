import { expect, it } from 'vitest';
import { carProblem, type SavedCar } from '../db/rules';
import { carFields, levelName, stepLevel, typedCar } from './carFields';

const car: SavedCar = { name: 'Egea', bodyType: 'suv', tankLitres: 50, averageConsumption: 7.2 };

it('shows a saved car in Turkish and reads it back unchanged', () => {
  expect(carFields(car)).toEqual({ name: 'Egea', bodyType: 'suv', tank: '50', average: '7,2' });
  expect(typedCar(carFields(car))).toEqual(car);
});

it('leaves missing or malformed amounts to be refused', () => {
  const problem = (changed: object) => carProblem(typedCar({ ...carFields(car), ...changed }), []);
  expect(problem({})).toBeNull();
  for (const text of ['', '0', '-5', '50 L', '1.2.3']) {
    expect(problem({ tank: text })).toBe('invalidTank');
    expect(problem({ average: text })).toBe('invalidAverage');
  }
  expect(carProblem(typedCar(carFields(undefined)), [])).toBe('missingName');
});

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
