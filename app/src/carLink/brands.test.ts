import { expect, it } from 'vitest';
import popular from '../garage/popular.json';
import { BRANDS, brandOf, linkable } from './brands';

it('knows the maker of every listed model', () => {
  for (const { make, model } of popular) expect(brandOf(`${make} ${model}`)).toBeDefined();
});

it('goes by the picture first, then the name, and says when neither tells', () => {
  expect(brandOf('BMW 320i', 'Kırmızı')?.name).toBe('BMW');
  expect(brandOf('MINI BMW')?.name).toBe('MINI');
  expect(brandOf('', 'Kırmızı Mini Cooper')?.name).toBe('MINI');
  expect(brandOf('Kia Sportage')?.api).toBe('kia');
  expect(brandOf('', 'Volvo XC60')?.api).toBe('volvo');
  expect(brandOf('Mazda Demio')?.api).toBe('none');
  expect(brandOf('Range Rover Evoque')?.api).toBe('jlr');
  expect(brandOf('Toyota Vitz', 'BMW')?.name).toBe('Toyota');
  expect(brandOf('', 'Annemin arabası')).toBeUndefined();
});

it('offers an account on the car’s page only for makers that owners can link', () => {
  const names = BRANDS.filter(linkable).map(({ name }) => name);
  expect(names).toEqual([
    'MINI',
    'BMW',
    'Ford',
    'Genesis',
    'Hyundai',
    'Jaguar',
    'Kia',
    'Land Rover',
    'Škoda',
  ]);
});
