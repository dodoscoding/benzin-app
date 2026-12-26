import { expect, it } from 'vitest';
import { type LiquidTicks, liquidTick, startTicks, type Tick } from './liquidTicks';

type Move = [dx: number, time: number];

/** The ticks a drag gives, as [time, strength], from a finger that lands at time 0. */
function drag(moves: Move[], level = 0.5, ticks: LiquidTicks = startTicks(0)) {
  const due: [number, Tick][] = [];
  for (const [dx, time] of moves) {
    const next = liquidTick(ticks, dx, time, level);
    ticks = next.ticks;
    if (next.tick) due.push([time, next.tick]);
  }
  return due;
}

/** A second of moves at a steady speed, one each frame of 16 ms. */
const steady = (speed: number): Move[] =>
  Array.from({ length: 62 }, (_, i) => [speed * 0.016, (i + 1) * 16]);

it('ticks sparsely and softly on a slow drag', () => {
  const due = drag(steady(100));
  expect(due.length).toBe(5);
  expect(new Set(due.map(([, tick]) => tick))).toEqual(new Set(['soft']));
});

it('ticks denser and stronger the faster the finger goes, in either direction', () => {
  const light = drag(steady(-300)),
    medium = drag(steady(1000));
  expect(light.length).toBe(10);
  expect(light[1]![1]).toBe('light');
  expect(medium.length).toBe(16);
  expect(medium[1]![1]).toBe('medium');
});

it('never ticks less often for a faster drag', () => {
  const counts = [100, 200, 250, 300, 400, 800, 3000].map((v) => drag(steady(v)).length);
  expect(counts).toEqual([...counts].sort((a, b) => a - b));
});

it('gives no tick to a finger that stays still', () => {
  expect(
    drag([
      [0, 100],
      [0, 1000],
    ]),
  ).toEqual([]);
});

it('leaves 50 ms between two ticks', () => {
  expect(
    drag([
      [20, 16],
      [20, 40],
      [20, 65],
      [20, 66],
    ]),
  ).toEqual([
    [16, 'medium'],
    [66, 'medium'],
  ]);
});

it('drops the travel that comes too early instead of ticking for it later', () => {
  expect(
    drag([
      [20, 16],
      [200, 32],
      [200, 48],
      [1, 200],
      [1, 400],
    ]),
  ).toEqual([[16, 'medium']]);
});

it('reads a slow move after a pause as slow', () => {
  expect(
    drag([
      [20, 16],
      [6, 2000],
      [6, 2060],
    ]).at(-1),
  ).toEqual([2060, 'soft']);
});

it('reads a fast move after a rest as fast, however long the rest was', () => {
  for (const rest of [60, 1000, 60_000]) expect(drag([[20, rest]])).toEqual([[rest, 'medium']]);
});

it('reads a fast move after a pause mid-drag as fast', () => {
  // Slow moves leave 10 points towards the next tick, then the finger stops.
  const slow: Move[] = Array.from({ length: 10 }, (_, i) => [1, (i + 1) * 16]);
  expect(drag([...slow, [20, 260]])).toEqual([[260, 'medium']]);
  expect(drag([...slow, [20, 1160]])).toEqual([[1160, 'medium']]);
});

it('takes two moves with the same time', () => {
  expect(
    drag([
      [6, 0],
      [6, 0],
    ]),
  ).toEqual([[0, 'medium']]);
});

it('gives no tick for an empty tank', () => {
  expect(drag(steady(1000), 0)).toEqual([]);
});
