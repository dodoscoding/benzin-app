import { expect, it } from 'vitest';
import catalog from './catalog.json';
import { autoPhoto } from './autoPhoto';

it('matches catalog names even with a different year', () => {
  for (const car of catalog) {
    expect(autoPhoto(car.name + ' ' + car.year)?.id, car.name).toBe(car.id);
    expect(autoPhoto(car.name + ' 1990')?.name, car.name).toBe(car.name);
  }
});
it('matches engine labels and model-only names', () => {
  expect(autoPhoto('TOYOTA Corolla 1.6 (110 HP)')?.name).toBe('Toyota Corolla');
  expect(autoPhoto('2018 Golf')?.name).toBe('Volkswagen Golf');
  expect(autoPhoto('BMW 1 Series 118i Hatchback (F40) 140 HP')?.name).toContain('F40');
  expect(autoPhoto('Toyota')).toBeUndefined();
  expect(autoPhoto('2020')).toBeUndefined();
});
it('gives no picture of another model whose name only begins the same', () => {
  for (const other of [
    'MAZDA 323 (BG) Sedan 1.6',
    'MAZDA 626',
    'MAZDA CX-50 2.5L',
    'FORD Mustang Mach-E GT',
    'BYD Seal U DM-i 2024',
    'BYD Sealion 7',
    'Land Rover Range Rover Evoque 2.0',
    'CITROEN C4 Picasso 1.6L',
  ])
    expect(autoPhoto(other), other).toBeUndefined();
  expect(autoPhoto('MAZDA 3 / Axela Sedan 2.0L')?.name).toBe('Mazda 3');
  expect(autoPhoto('Ford Mustang GT')?.name).toBe('Ford Mustang');
  expect(autoPhoto('BYD Seal 2023')?.name).toBe('BYD Seal');
  expect(autoPhoto('Golf8')?.name).toBeUndefined();
  expect(autoPhoto('VW Golf8')?.name).toBe('Volkswagen Golf');
});

it('prefers the photo of the same generation over one from a nearer year', () => {
  for (const { name, from, to } of catalog.filter((car) => car.from)) {
    for (const year of [from!, to!]) {
      const shown = autoPhoto(name, year)!;
      expect([name, year, shown.from! <= year && year <= shown.to!]).toEqual([name, year, true]);
    }
  }
});

it('has no generation that ends before it begins', () => {
  expect(catalog.filter(({ from, to }) => !from !== !to || (from && from > to!))).toEqual([]);
});
