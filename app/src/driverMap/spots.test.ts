/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { parking } from './parking';
import { repairShops, stationNames } from './shops';
import { listedSpots, namedStations, ownSpots, parkedAt } from './spots';

describe('the lists', () => {
  it.each([
    ['stationNames', stationNames, 200],
    ['repairShops', repairShops, 300],
    ['parking', parking, 800],
  ] as const)('covers only Cyprus, without duplicates: %s', (_, list, least) => {
    expect(list.length).toBeGreaterThan(least);
    const outside = list.filter(
      ([latitude, longitude]) =>
        !(latitude > 34.5 && latitude < 35.75 && longitude > 32.2 && longitude < 34.65),
    );
    expect(outside).toEqual([]);
    expect(new Set(list.map(String)).size).toBe(list.length);
  });

  it('come under their own licences', () => {
    const file = (name: string) => readFileSync(new URL(name, import.meta.url), 'utf8');
    expect(file('./shops.ts')).toContain('https://cdla.dev/permissive-2-0/');
    expect(file('./parking.ts')).toContain('© OpenStreetMap contributors');
    expect(file('./parking.ts')).toContain('https://opendatacommons.org/licenses/odbl/1-0/');
  });

  it('name about half of the stations, and give everything an id of its own', () => {
    const spots = listedSpots();
    const named = spots.station.filter(({ name }) => name);
    expect(named.length).toBeGreaterThan(spots.station.length * 0.45);
    const all = Object.values(spots).flat();
    expect(new Set(all.map(({ id }) => id)).size).toBe(all.length);
  });
});

it('gives each name to the one station nearest to it', () => {
  // 0.0005 degrees north are about 56 m.
  const points = [
    [35, 33],
    [35.0005, 33],
    [35.1, 33],
  ] as const;
  const names = [
    [35.0004, 33, 'B'],
    [35.0002, 33, 'A'],
    [35.12, 33, 'Too far'],
  ] as const;
  expect(namedStations(points, names).map(({ name }) => name)).toEqual(['A', 'B', '']);
});

it('marks the driver’s own places by the name they know', () => {
  const home = {
    id: 3,
    kind: 'home',
    name: null,
    icon: null,
    latitude: 35,
    longitude: 33,
    auto: 1,
  };
  expect(ownSpots([home as never], () => 'Ev')).toEqual([
    {
      id: 'own:3',
      kind: 'own',
      name: 'Ev',
      latitude: 35,
      longitude: 33,
      place: { kind: 'home', icon: null },
    },
  ]);
});

describe('where the car was left', () => {
  const trip = (id: number | null, endedAt: number, excluded = false) => ({
    id,
    endedAt,
    excluded,
  });
  const readRoute = vi.fn(({ id }: { id: number | null }) => [
    { latitude: 1, longitude: 1 },
    { latitude: 35, longitude: id ?? 0, speed: 3 },
  ]);

  it('is the end of the last trip that was in this car', () => {
    const trips = [trip(2, 200), trip(1, 100), trip(3, 300, true)];
    expect(parkedAt(trips, readRoute)).toEqual({ latitude: 35, longitude: 2 });
  });

  it('isn’t known on the way, without trips or without a route', () => {
    expect(parkedAt([trip(1, 100), trip(null, 200)], readRoute)).toBeNull();
    expect(parkedAt([], readRoute)).toBeNull();
    expect(parkedAt([trip(1, 100)], () => [])).toBeNull();
    expect(parkedAt([trip(1, 100)])).toBeNull();
  });
});
