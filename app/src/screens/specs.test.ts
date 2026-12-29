import { it, expect } from 'vitest';
import { searchModels } from '../garage/models';
import { findSpecs, queryFor } from './specs';
it('offers both 2012 automatic coupes and the manual without including sedans', () => {
  const hits = findSpecs(queryFor('Mercedes-Benz C 180 Coupé', 2012));
  expect(hits.map((h) => [h.tank, h.average])).toEqual([
    [59, 6.1],
    [59, 6.8],
    [59, 6.4],
  ]);
  expect(findSpecs('c180 coupe 2014').map((h) => h.average)).toEqual([6.1]);
});
it('filters model years and never invents data for an unknown car', () => {
  expect(findSpecs('VW Golf 2017').length).toBeGreaterThan(0);
  expect(findSpecs('xxxunknown 2017')).toEqual([]);
  expect(findSpecs('2012')).toEqual([]);
});

it('only matches BMW series by model, never engine, year, gearbox or power', () => {
  for (const query of ['bmw 3', 'BMW3', 'BMW 3 serie', 'BMW 3 Serisi', 'bmw 3-series']) {
    const hits = findSpecs(query);
    expect(hits.length).toBeGreaterThan(10);
    expect(hits.every((x) => /^BMW 3[ -]Series/i.test(x.label))).toBe(true);
  }
  const sedan = findSpecs('BMW 3 Serie 2008 model');
  expect(sedan.some((s) => s.label.includes('E90'))).toBe(true);
  expect(findSpecs('bmw 18i 2020').some((s) => s.label.includes('F40'))).toBe(true);
  const known = findSpecs('BMW 118i 2020').slice(0, 4);
  expect(known.every((s) => s.label.includes('118i Hatchback (F40)'))).toBe(true);
  expect(findSpecs('BMW 118i 2020').some((s) => s.label.includes('(F20)'))).toBe(false);
});

it('finds a car still on sale by its year, although the list has no end year for it', () => {
  const corollas = (year: number) => findSpecs('Toyota Corolla ' + year).filter((s) => !s.to);
  expect(corollas(2025).length).toBeGreaterThan(0);
  expect(corollas(2025).every((s) => s.from <= 2025 && s.from >= 2017)).toBe(true);
  expect(searchModels('Toyota Corolla 2025').length).toBeGreaterThan(0);
  // The end year is also missing for old models. Those don't count as sold for ever.
  expect(findSpecs('Acua TLX 2023')).not.toEqual([]);
  expect(findSpecs('Acua TLX 2024')).toEqual([]);
  expect(findSpecs('Acua TLX 2014')).toEqual([]);
});

it('takes 2008 after Peugeot for the model, and any other year for the year', () => {
  const labels = (query: string) => findSpecs(query).map((s) => s.label);
  expect(labels('Peugeot 2008').length).toBeGreaterThan(10);
  expect(labels('Peugeot 2008').every((label) => / 2008 /.test(label))).toBe(true);
  const dated = findSpecs('Peugeot 2008 2015');
  expect(dated.length).toBeGreaterThan(0);
  expect(dated.every((s) => / 2008 /.test(s.label) && s.from <= 2015)).toBe(true);
  expect(labels('Peugeot 207 2008').length).toBeGreaterThan(0);
  expect(labels('Peugeot 207 2008').every((label) => / 207/.test(label))).toBe(true);
});

it('finds a car by its Japanese name, with the rows of that model only', () => {
  for (const [query, model] of [
    ['Mazda Demio', /^MAZDA (Mazda )?2 /],
    ['demio 2015', /^MAZDA (Mazda )?2 /],
    ['DEMİO', /^MAZDA (Mazda )?2 /],
    ['Toyota Vitz 2010', /Yaris/],
    ['Nissan March', /Micra/],
    ['Honda Vezel', /HR-V/],
  ] as const) {
    const labels = findSpecs(query).map((s) => s.label);
    expect(labels.length, query).toBeGreaterThan(0);
    expect(labels.filter((label) => !model.test(label)), query).toEqual([]);
  }
});

it('offers the model that was typed before others with the same number', () => {
  const labels = findSpecs('Mazda 2 2021').map((s) => s.label);
  const last = labels.findLastIndex((label) => /^MAZDA (Mazda )?2 /.test(label));
  expect(last).toBeGreaterThanOrEqual(0);
  expect(labels.slice(0, last + 1).every((label) => /^MAZDA (Mazda )?2 /.test(label))).toBe(true);
});
