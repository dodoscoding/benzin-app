import { expect, it } from 'vitest';
import { browse } from './browse';
import catalog from './catalog.json';

it('retains the two previous BMW records alongside global and local picks', () => {
  const all = browse('', false);
  expect(new Set(all.map((r) => r.id)).size).toBe(catalog.length);
  expect(all.filter((r) => !r.choice)).toHaveLength(catalog.length);
  expect(browse('', true)).toHaveLength(catalog.filter((car) => car.kktc).length);
  expect(browse('Demio 2017', true)[0].id).toBe('mazda-demio-2017');
  expect(browse('BMW 3 2008', false)[0].id).toBe('bmw-3-series-e90-2008');
  expect(browse('BMW 118i', false)[0].id).toBe('bmw-118i-f40-2020');
});

it('finds the Peugeot 2008 by its name', () => {
  expect(browse('Peugeot 2008', false).map((r) => r.name)).toEqual(['Peugeot 2008']);
});
