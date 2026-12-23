/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { nearestStation } from './nearestStation';
import { stations } from './stations';

describe('stations', () => {
  it('covers the whole island of Cyprus, without duplicates, under its own licence', () => {
    expect(stations.length).toBeGreaterThan(400);
    const outside = stations.filter(
      ([latitude, longitude]) =>
        !(latitude > 34.5 && latitude < 35.75 && longitude > 32.2 && longitude < 34.65),
    );
    expect(outside).toEqual([]);
    expect(new Set(stations.map(String)).size).toBe(stations.length);
    const file = readFileSync(new URL('./stations.ts', import.meta.url), 'utf8');
    expect(file).toContain('© OpenStreetMap contributors');
    expect(file).toContain('https://opendatacommons.org/licenses/odbl/1-0/');
  });
});

it('finds the nearest station and its distance', () => {
  const list = [
    [35, 33.02],
    [35.01, 33],
    [34, 33],
  ] as const;
  // 0.01 degrees north is about 1112 m. At this latitude, 0.02 degrees east is about 1822 m.
  const nearest = nearestStation({ latitude: 35, longitude: 33 }, list);
  expect(nearest).toMatchObject({ latitude: 35.01, longitude: 33 });
  expect(nearest?.distanceM).toBeCloseTo(1112, 0);
  expect(nearestStation({ latitude: 35, longitude: 33 }, [])).toBeNull();
});
