/// <reference types="node" />
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { beforeEach, expect, it, vi } from 'vitest';

let sqlite: DatabaseSync;
vi.mock('expo-sqlite', () => ({
  openDatabaseSync: () => ({
    execSync: (sql: string) => sqlite.exec(sql),
    getAllSync: (sql: string, p: SQLInputValue[] = []) => sqlite.prepare(sql).all(...p),
    getFirstSync: (sql: string, p: SQLInputValue[] = []) => sqlite.prepare(sql).get(...p) ?? null,
    runSync: (sql: string, p: SQLInputValue[] = []) => sqlite.prepare(sql).run(...p),
    withTransactionSync: (task: () => void) => task(),
  }),
}));

let store: typeof import('./store');
beforeEach(async () => {
  sqlite = new DatabaseSync(':memory:');
  vi.resetModules();
  store = await import('./store');
});

const HOME = { latitude: 35.2, longitude: 33.3 };
const SCHOOL = { latitude: 35.3, longitude: 33.4 };

it('reads where recent trips of every car began and ended', () => {
  const day = 24 * 3_600_000;
  const trip = (id: number, carId: number, start: number) => {
    sqlite
      .prepare(
        'INSERT INTO trip (id, carId, startedAt, endedAt, distanceKm, averageMovingKmh) VALUES (?, ?, ?, ?, 9, 40)',
      )
      .run(id, carId, start, start + 100);
    [HOME, { latitude: 35.25, longitude: 33.35 }, SCHOOL].forEach((p, i) =>
      sqlite
        .prepare('INSERT INTO trip_point VALUES (?, ?, ?, ?, ?, 5, 9)')
        .run(`${id}/${i}`, id, start + i * 50, p.latitude, p.longitude),
    );
  };
  trip(1, 1, day);
  trip(2, 1, 100 * day);
  trip(3, 2, 101 * day);
  expect(store.readTripEnds(50 * day)).toEqual([
    { startedAt: 100 * day, endedAt: 100 * day + 100, first: HOME, last: SCHOOL },
    { startedAt: 101 * day, endedAt: 101 * day + 100, first: HOME, last: SCHOOL },
  ]);
});

it('names the ends of a trip only once a place is saved', () => {
  sqlite.exec(`
    INSERT INTO trip (id, carId, startedAt, endedAt, distanceKm, averageMovingKmh) VALUES (1, 1, 5, 9, 9, 40);
    INSERT INTO trip_point VALUES ('a', 1, 5, 35.2, 33.3, 5, 9), ('b', 1, 9, 35.3, 33.4, 5, 9);
  `);
  expect(store.withPlaces([{ startedAt: 5 }])).toEqual([{ startedAt: 5 }]);
  store.savePlace(SCHOOL, 'school');
  expect(store.withPlaces([{ startedAt: 5 }, { startedAt: 20 }])).toEqual([
    { startedAt: 5, from: undefined, to: { kind: 'school', name: 'Okul' } },
    { startedAt: 20 },
  ]);
});

it('offers a stop during a recent trip, and none once it is a station', async () => {
  const { nearestKnownStation } = await import('./stationLookup');
  const now = 1_000_000_000_000;
  const PUMP = { latitude: 35.25, longitude: 33.35 };
  sqlite.exec(`INSERT INTO trip (id, carId, startedAt, endedAt, distanceKm, averageMovingKmh)
               VALUES (1, 1, ${now - 900_000}, ${now - 300_000}, 9, 40)`);
  for (const [i, [ago, p]] of (
    [
      [900, HOME],
      [700, PUMP],
      [500, { latitude: 35.27, longitude: 33.37 }],
      [450, { latitude: 35.28, longitude: 33.38 }],
      [300, SCHOOL],
    ] as const
  ).entries())
    sqlite
      .prepare('INSERT INTO trip_point VALUES (?, 1, ?, ?, ?, 5, 9)')
      .run(`${i}`, now - ago * 1000, p.latitude, p.longitude);
  expect(store.readPlaces(now).stops).toContainEqual({ ...PUMP, at: now - 700_000 });
  expect(nearestKnownStation(PUMP)!.distanceM).toBeGreaterThan(100);
  store.savePlace(PUMP, 'station');
  expect(nearestKnownStation(PUMP)!.distanceM).toBeCloseTo(0);
  expect(store.readPlaces(now).stops).not.toContainEqual({ ...PUMP, at: now - 700_000 });
});

it('saves home by itself from trips that were already there, and not again once deleted', () => {
  const at = (day: number, hour: number) => new Date(2026, 11, day, hour).getTime();
  const trip = (id: number, start: number, from: typeof HOME, to: typeof HOME) => {
    sqlite
      .prepare(
        'INSERT INTO trip (id, carId, startedAt, endedAt, distanceKm, averageMovingKmh) VALUES (?, ?, ?, ?, 9, 40)',
      )
      .run(id, id % 2, start, start + 1000);
    const point = sqlite.prepare('INSERT INTO trip_point VALUES (?, ?, ?, ?, ?, 5, 9)');
    point.run(`${id}a`, id, start, from.latitude, from.longitude);
    point.run(`${id}b`, id, start + 1000, to.latitude, to.longitude);
  };
  trip(1, at(27, 20), SCHOOL, HOME);
  trip(2, at(28, 10), HOME, SCHOOL);
  trip(3, at(28, 20), SCHOOL, HOME);
  store.detectPlaces(at(29, 9));
  expect(store.savedPlaces()).toEqual([]);
  trip(4, at(29, 10), HOME, SCHOOL);
  store.detectPlaces(at(29, 12));
  store.detectPlaces(at(29, 13));
  expect(store.savedPlaces()).toEqual([
    { id: 1, kind: 'home', name: null, icon: null, auto: 1, ...HOME },
  ]);
  store.removePlace(1);
  store.detectPlaces(at(29, 14));
  expect(store.savedPlaces()).toEqual([]);
  // The driver can still name it.
  store.savePlace(HOME, 'home');
  expect(store.savedPlaces()).toMatchObject([{ kind: 'home', auto: 0 }]);
});

it('keeps named and refused places apart, and one home', () => {
  expect(store.savePlace(HOME, 'home')).toBe(true);
  expect(store.savePlace(SCHOOL, 'home')).toBe(true);
  expect(store.savePlace(HOME, 'other', ' Spor ')).toBe(true);
  expect(store.savePlace(HOME, 'other', ' ')).toBe(false);
  store.refusePlace({ latitude: 35, longitude: 33 });
  expect(store.savedPlaces().map(({ kind, name }) => [kind, name])).toEqual([
    ['home', null],
    ['other', 'Spor'],
  ]);
  expect(store.savedPlaces()[0]).toMatchObject(SCHOOL);
  expect(store.refusedPlaces()).toEqual([{ latitude: 35, longitude: 33 }]);
  const [, gym] = store.savedPlaces();
  expect(store.savePlace(gym, 'work', undefined, { replaces: gym.id })).toBe(true);
  expect(store.savedPlaces().map(({ kind }) => kind)).toEqual(['home', 'work']);
  store.removePlace(store.savedPlaces()[0].id);
  expect(store.savedPlaces()).toHaveLength(1);
});

it('keeps a removed place refused, and no older refusal beside it', () => {
  const near = { latitude: HOME.latitude + 0.0005, longitude: HOME.longitude };
  store.refusePlace(near);
  store.refusePlace(SCHOOL);
  store.savePlace(HOME, 'home');
  store.removePlace(store.savedPlaces()[0].id);
  const refused = store.refusedPlaces();
  expect(refused).toHaveLength(2);
  expect(refused).toEqual(expect.arrayContaining([SCHOOL, HOME]));
});

it('keeps the picture and the new spot of a place that is changed', () => {
  store.savePlace(HOME, 'other', 'Spor', { icon: 'gym' });
  const [{ id }] = store.savedPlaces();
  store.savePlace(SCHOOL, 'other', 'Havuz', { icon: 'sea', replaces: id });
  expect(store.savedPlaces()).toMatchObject([{ name: 'Havuz', icon: 'sea', auto: 0, ...SCHOOL }]);
  store.savePlace(SCHOOL, 'school', '', { icon: 'sea', replaces: store.savedPlaces()[0].id });
  expect(store.savedPlaces()).toMatchObject([{ kind: 'school', name: null, icon: null }]);
});

it('forgets a refusal once the driver names the place', () => {
  store.refusePlace({ ...HOME, latitude: HOME.latitude + 0.0005 });
  store.refusePlace(SCHOOL);
  store.savePlace(HOME, 'home');
  expect(store.refusedPlaces()).toEqual([SCHOOL]);
});
