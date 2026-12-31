import { expect, it } from 'vitest';
import { stopsOf } from './stops';
import type { RoutePoint } from './trip';

const MIN = 60_000;
/** A point every 10 s at 72 km/h, from a time and a place on the road in km. */
const drive = (count: number, time: number, km: number): RoutePoint[] =>
  Array.from({ length: count }, (_, i) => ({
    latitude: 35 + (km + i * 0.2) / 111.195,
    longitude: 33,
    speed: 20,
    time: time + i * 10_000,
  }));
const out = drive(31, 0, 0); // 5 minutes, 6 km

it('finds a long stop during which no point was recorded', () => {
  // It drove on 200 m before the recording went on.
  const route = [...out, ...drive(31, 30 * MIN, 6.2)];
  expect(stopsOf(route)).toEqual([
    { latitude: out[30].latitude, longitude: 33, from: 5 * MIN, until: 30 * MIN },
  ]);
});

it('finds a stop whose positions waver', () => {
  const still = [5.5, 7, 9].map((minute, i) => ({ ...out[30], latitude: out[30].latitude + i * 1e-4, time: minute * MIN }));
  expect(stopsOf([...out, ...still, ...drive(31, 9.2 * MIN, 6.1)])).toMatchObject([
    { from: 5 * MIN, until: 9 * MIN },
  ]);
});

it('leaves out traffic lights, the arrival, lost positions at speed and routes without times', () => {
  expect(stopsOf([...out, ...drive(31, 7 * MIN, 6)])).toEqual([]);
  expect(stopsOf([...out, { ...out[30], time: 20 * MIN }])).toEqual([]);
  expect(stopsOf([...out, ...drive(31, 10 * MIN, 12)])).toEqual([]);
  expect(stopsOf(out.map(({ latitude, longitude }) => ({ latitude, longitude })))).toEqual([]);
  expect(stopsOf([])).toEqual([]);
});

it('finds each of several stops', () => {
  const route = [...out, ...drive(31, 15 * MIN, 6), ...drive(31, 40 * MIN, 12)];
  expect(stopsOf(route).map(({ from, until }) => [from / MIN, until / MIN])).toEqual([
    [5, 15],
    [20, 40],
  ]);
});
