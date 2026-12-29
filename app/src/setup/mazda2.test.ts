import { expect, it } from 'vitest';
import { autoPhoto } from '../garage/autoPhoto';
import { browse } from '../garage/browse';
import { enginesOf, findModels, pictureFor } from './carFinder';

it('offers the 2021 Mazda 2 with its own engines and photo', () => {
  expect(findModels('mazda 2 2021')).toContainEqual({ name: 'Mazda 2' });
  expect(browse('Mazda 2 2021', true)[0].id).toBe('mazda-2-2021');
  expect(autoPhoto('Mazda 2', 2021)?.id).toBe('mazda-2-2021');
  const engines = enginesOf('Mazda 2', 2021);
  expect(engines.map((e) => `${e.title} ${e.gearbox} ${e.hp}`)).toEqual([
    '1.5 L automatic 73',
    '1.5 L automatic 90',
    '1.5 L manual 90',
  ]);
  for (const { label } of engines)
    expect(pictureFor('Mazda 2', 2021, label)).toEqual({ use: 'mazda-2-2021' });
});

it('keeps each generation of the Mazda 2 to its years', () => {
  for (const [year, id] of [
    [2014, 'mazda-2-2014'],
    [2015, 'mazda-2-2021'],
    [2022, 'mazda-2-2021'],
    [2023, 'mazda-2-2025'],
  ] as const)
    expect(pictureFor('Mazda 2', year), String(year)).toEqual({ use: id });
});
