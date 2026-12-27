/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { falling } from './falling';

const drawn = (d: string) => d.split('M').length - 1;

it('draws drops in the rain, flakes in the snow and nothing on the other roads', () => {
  expect(falling('rain', 364, 170).map(({ d }) => drawn(d))).toEqual([80, 26]);
  expect(falling('snow', 364, 170)).toHaveLength(3);
  for (const scene of ['sunset', 'night', 'plain'] as const) {
    expect(falling(scene, 364, 170)).toEqual([]);
  }
});

it('draws fewer in the small widget, and the same ones every time', () => {
  expect(drawn(falling('rain', 170, 170)[0]!.d)).toBe(37);
  expect(falling('snow', 170, 170)).toEqual(falling('snow', 170, 170));
});

it('keeps the flakes off the texts, which are white too', () => {
  const middles = (width: number) =>
    falling('snow', width, 170).flatMap(({ d }) =>
      [...d.matchAll(/M([-\d.]+) ([-\d.]+)a([\d.]+)/g)].map(([, x, y, r]) => [
        Number(x) + Number(r),
        Number(y),
      ]),
    );
  expect(middles(364).length).toBeGreaterThan(50);
  expect(middles(170).length).toBeGreaterThan(15);
  // The number of the medium widget, and the line above the small one's.
  expect(middles(364).filter(([x, y]) => x! < 160 && y! > 70)).toEqual([]);
  expect(middles(170).filter(([x, y]) => x! < 150 && y! > 12 && y! < 64)).toEqual([]);
});

// Nothing here can run the Swift, so this only sees that it has the same layers.
it('has the same layers in the real widget', () => {
  const swift = readFileSync(
    new URL('../../widget-extension/FuelWidgets.swift', import.meta.url),
    'utf8',
  );
  for (const layer of [
    'count:80,seed:11,opacity:0.4,drop:11,stroke:0.7',
    'count:26,seed:29,opacity:0.6,drop:20,stroke:1.1',
    'count:90,seed:5,opacity:0.75,small:0.6,large:1.2',
    'count:34,seed:17,opacity:0.9,small:1,large:2.1',
    'count:7,seed:41,opacity:0.6,small:2.4,large:3.6',
  ])
    expect(swift).toContain(layer);
});
