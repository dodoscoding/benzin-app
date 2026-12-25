import { expect, it } from 'vitest';
import { initial, models, metrics, step } from './fuel';

it.each([
  [0, 38350, 720, 3600, 482, 7.2],
  [1, 31680, 810, 4050, 341, 8.1],
  [2, 36720, 640, 3200, 523, 6.4],
])('checks independent trips and refuels for model %i', (i, ml, short, long, range, cost) => {
  const start = initial(models[i]);
  expect(start.ml).toBe(ml);
  expect(metrics(start, 200).percent).toBe(start.model.percent);
  expect(step(start, 10).used).toBe(short);
  const trip = step(start, 50);
  expect(trip.ml).toBe(ml - long);
  expect(metrics(trip, 200)).toMatchObject({ range, cost, km: 50, tripKm: 50, lastCost: cost });
  const filled = step(trip, 'add10');
  expect(filled.ml).toBe(ml - long + 10000);
  expect(metrics(filled, 200)).toMatchObject({ cost, km: 50, lastCost: 20 });
  const full = step(filled, 'fill');
  expect(full.ml).toBe(start.model.capacity * 1000);
  expect(step(full, 'add10').added).toBe(full.added);
  expect(step(full, 'reset')).toEqual(start);
});
it.each(models)('stops at empty and resumes after refilling $name', (model) => {
  const start = initial(model);
  let tank = start;
  for (let i = 0; i < 14; i++) tank = step(tank, 50);
  expect(tank.ml).toBe(0);
  expect(tank.used).toBe(start.ml);
  expect(metrics(tank, 200).range).toBe(0);
  expect(metrics(tank, 200).km).toBeCloseTo(start.ml / (model.average * 10));
  const resumed = step(step(tank, 'add10'), 10);
  expect(metrics(resumed, 200).tripKm).toBe(10);
  expect(resumed.ml + resumed.used).toBe(start.ml + resumed.added);
});
it('changes the price without changing consumption', () => {
  const trip = step(step(initial(models[0]), 10), 50);
  expect(metrics(trip, 200)).toMatchObject({ km: 60, cost: 8.64 });
  expect(metrics(trip, 225)).toMatchObject({ km: 60, cost: 9.72 });
});

it('tracks simulated ignition without consuming fuel while idle', () => {
  const start = initial(models[2]);
  const running = step(start, 'start');
  expect(running.engineRunning).toBe(true);
  expect(step(running, 'stop')).toEqual(start);
  expect(step(step(running, 10), 'fill').engineRunning).toBe(false);
  expect(step({ ...start, ml: 0 }, 'start').engineRunning).toBe(false);
});
