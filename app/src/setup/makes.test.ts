import { expect, it } from 'vitest';
import { findModels } from './carFinder';
import { makeOf, MAKES } from './makes';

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

it('gives each make a colour', () => {
  for (const make of MAKES) expect(make.colour).toMatch(/^#[0-9a-f]{6}$/);
});

it.each([
  ['Toyota Vitz', 'Toyota'],
  ['Mercedes-Benz A-Class', 'Mercedes'],
  ['toyota co', 'Toyota'],
  ['SUZUKİ swıft', 'Suzuki'],
  ['KIA', 'Kia'],
])('knows the make that "%s" begins with', (text, make) => {
  expect(makeOf(text)?.name).toBe(make);
});

it.each(['Mini Cooper', '', 'Fordson', 'toyo', undefined])('finds no make in "%s"', (text) => {
  expect(makeOf(text)).toBeUndefined();
});
