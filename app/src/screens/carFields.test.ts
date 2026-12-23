import { expect, it } from 'vitest';
import { carProblem, type SavedCar } from '../db/rules';
import { carFields, typedCar } from './carFields';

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
