import { expect, it } from 'vitest';
import { browse } from './browse';
import { vehicle, parseVehicle } from './dynamic';

it('shows distinct global and KKTC selections and keeps every local entry accessible globally', () => {
  const all = browse('', false),
    local = browse('', true);
  expect(new Set(all.map((x) => x.id)).size).toBe(186);
  expect(local).toHaveLength(80);
  expect(local.every((x) => all.some((y) => x.id === y.id))).toBe(true);
  expect(all[0].name).toBe('Tesla Model Y');
  expect(local[0].name).toBe('Mazda Demio');
  expect(browse('F150', false)[0].name).toBe('Ford F-150');
  expect(browse('F150', true)).toHaveLength(0);
  expect(browse('Toyota Aygo', true)[0].year).toBe(2020);
});
it('prefills the requested year for imported models without substituting another generation', () => {
  expect(browse('demio 2017', true)[0].id).toBe('mazda-demio-2017');
  expect(browse('demio 2016', true)[0].choice).toEqual({
    make: 'Mazda',
    model: 'Demio',
    year: '2016',
  });
  for (const { choice } of browse('', false)) {
    if (!choice) continue;
    const car = vehicle(choice.make, choice.model, 2023)!;
    expect(parseVehicle(car.id)).toEqual(car);
  }
});
