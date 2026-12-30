import { expect, it } from 'vitest';
import { autoPhoto } from '../garage/autoPhoto';
import { browse } from '../garage/browse';
import { findCar } from '../garage/garage';
import { enginesOf, findModels, pictureFor } from './carFinder';

it('offers the 2021 Mazda 2 under both of its names, with its engines and photo', () => {
  for (const [name, id] of [
    ['Mazda 2', 'mazda-2-2021'],
    ['Mazda Demio', 'mazda-demio-2021'],
  ]) {
    expect(findModels(name + ' 2021').map((m) => m.name)).toContain(name);
    expect(browse(name + ' 2021', true).map((car) => car.id)).toContain(id);
    expect(autoPhoto(name, 2021)?.id).toBe(id);
    const engines = enginesOf(name, 2021);
    expect(engines.map((e) => `${e.title} ${e.gearbox} ${e.hp}`)).toEqual([
      '1.5 L automatic 73',
      '1.5 L automatic 90',
      '1.5 L manual 90',
    ]);
    for (const { label } of engines) expect(pictureFor(name, 2021, label)).toEqual({ use: id });
  }
  expect(findCar('mazda-demio-2021')?.png).toBe(findCar('mazda-2-2021')?.png);
});

it('finds it by both names written together', () => {
  expect(browse('mazda demio 2 2021 model', false).map((car) => car.id)).toEqual([
    'mazda-demio-2021',
  ]);
  expect(findModels('mazda demio 2 2021 model')[0].name).toBe('Mazda Demio');
});

it('keeps each generation to its years', () => {
  for (const [name, year, id] of [
    ['Mazda 2', 2014, 'mazda-2-2014'],
    ['Mazda 2', 2015, 'mazda-2-2017'],
    ['Mazda 2', 2019, 'mazda-2-2017'],
    ['Mazda 2', 2020, 'mazda-2-2021'],
    ['Mazda 2', 2022, 'mazda-2-2021'],
    ['Mazda 2', 2023, 'mazda-2-2025'],
    ['Mazda Demio', 2014, 'mazda-demio-2013'],
    ['Mazda Demio', 2019, 'mazda-demio-2017'],
    ['Mazda Demio', 2020, 'mazda-demio-2021'],
    ['Mazda Demio', 2024, 'mazda-demio-2021'],
  ] as const)
    expect(pictureFor(name, year), `${name} ${year}`).toEqual({ use: id });
});
