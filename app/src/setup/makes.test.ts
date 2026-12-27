import { expect, it } from 'vitest';
import { findModels } from './carFinder';
import { MAKES } from './makes';

const names = (query: string) => findModels(query).map((m) => m.name);

it.each(MAKES.map((make) => make.name))('finds the models of %s and no others', (make) => {
  const found = names(make);
  expect(found.length).toBeGreaterThan(0);
  expect(found.filter((name) => !name.startsWith(make))).toEqual([]);
});

it('lists the cars most seen in Cyprus first', () => {
  expect(names('Toyota')[0]).toBe('Toyota Vitz');
  expect(names('Mazda')[0]).toBe('Mazda Demio');
});

it('lists a make once', () => {
  const makes = MAKES.map((make) => make.name);
  expect(new Set(makes).size).toBe(makes.length);
});

it('fills every row of three', () => {
  expect(MAKES.length % 3).toBe(0);
});
