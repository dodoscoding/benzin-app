import { expect, it } from 'vitest';
import catalog from './catalog.json';
import { autoPhoto } from './autoPhoto';

it('matches catalog names even with a different year', () => {
  for (const car of catalog) {
    expect(autoPhoto(car.name + ' 2021')?.id, car.name).toBe(car.id);
  }
});
it('matches engine labels and model-only names', () => {
  expect(autoPhoto('TOYOTA Corolla 1.6 (110 HP)')?.name).toBe('Toyota Corolla');
  expect(autoPhoto('2018 Golf')?.name).toBe('Volkswagen Golf');
  expect(autoPhoto('BMW 1 Series 118i Hatchback (F40) 140 HP')?.name).toContain('F40');
  expect(autoPhoto('Toyota')).toBeUndefined();
  expect(autoPhoto('2020')).toBeUndefined();
});
