/// <reference types="node" />
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { estimate } from 'fuel-engine';
import { beforeEach, expect, it, vi } from 'vitest';
import { fuelState } from '../fuel/fuelState';
import type { TripPoint } from '../tracking/trip';

// The real storage code on Node's SQLite, as in the storage tests.
let sqlite: DatabaseSync;
vi.mock('expo-sqlite/kv-store', () => ({ default: { getItemSync: () => null } }));
vi.mock('expo-sqlite', () => ({
  openDatabaseSync: () => ({
    execSync: (sql: string) => sqlite.exec(sql),
    getAllSync: (sql: string, params: SQLInputValue[] = []) => sqlite.prepare(sql).all(...params),
    getFirstSync: (sql: string, params: SQLInputValue[] = []) =>
      sqlite.prepare(sql).get(...params) ?? null,
    runSync(sql: string, params: SQLInputValue[] = []) {
      const { changes, lastInsertRowid } = sqlite.prepare(sql).run(...params);
      return { changes, lastInsertRowId: lastInsertRowid };
    },
    withTransactionSync(task: () => void) {
      sqlite.exec('BEGIN');
      try {
        task();
        sqlite.exec('COMMIT');
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  }),
}));

const now = new Date(2026, 11, 23, 12).getTime();
const HOUR = 3_600_000;

async function launch() {
  vi.resetModules();
  const storage = await import('../db/history');
  const { tripStore } = await import('../tracking/store');
  const { storedSource } = await import('../fuel/storedSource');
  const { exportData } = await import('./exportData');
  return { ...storage, tripStore, storedSource, exportData };
}

/** One point every 10 s at 72 km/h, which is 0.2 km a point. */
function drive(startedAt: number, points: number): TripPoint[] {
  return Array.from({ length: points }, (_, i) => ({
    id: `${startedAt}-${i}`,
    time: startedAt + i * 10_000,
    latitude: 41 + (i * 0.2) / 111.195,
    longitude: 29,
    accuracy: 5,
    speed: 20,
  }));
}

/** A car with every kind of entry, a finished trip, a "Başka araç" trip and one in progress. */
async function history() {
  const s = await launch();
  s.saveCar({ name: 'C 200', bodyType: 'sedan', tankLitres: 50, averageConsumption: 7.2 });
  s.fillUps.add({ time: now - 10 * HOUR, litres: 40, full: true });
  s.odometerReadings.add({ time: now - 10 * HOUR, km: 1000 });
  for (const [hoursAgo, points] of [
    [8, 101],
    [6, 51],
  ]) {
    const recorded = drive(now - hoursAgo * HOUR, points);
    recorded.forEach((p) => s.tripStore.addPoint(p));
    const startedAt = now - hoursAgo * HOUR;
    const endedAt = recorded[recorded.length - 1].time;
    s.tripStore.closeOpenPoints({
      startedAt,
      endedAt,
      distanceKm: (points - 1) * 0.2,
      averageMovingKmh: 72,
    });
  }
  s.setNotMyCar(2, true);
  s.levelReadings.add({ time: now - 4 * HOUR, level: 0.5 });
  s.fillUps.add({ time: now - 3 * HOUR, litres: 5, full: false });
  s.odometerReadings.add({ time: now - 2 * HOUR, km: 1100 });
  vi.setSystemTime(now + 60_000); // so the points below reach the screens
  drive(now - HOUR, 51).forEach((p, i) => {
    vi.setSystemTime(now + 60_000 * (i + 1));
    s.tripStore.addPoint(p);
  });
  sqlite.exec(`
    INSERT INTO station_question (stoppedAt, dueAt, latitude, longitude)
      VALUES (${now}, ${now}, 35.111, 33.222);
    INSERT INTO latest_stop (id, stoppedAt, latitude, longitude)
      VALUES (1, ${now}, 35.111, 33.222);
    INSERT INTO due_date (carId, kind, day, daysBefore) VALUES (1, 'sigorta', '2027-03-31', 15);
  `);
  return s;
}

/** The file as it is read again. */
const file = (data: unknown) => JSON.parse(JSON.stringify(data));

beforeEach(() => {
  sqlite = new DatabaseSync(':memory:');
  vi.useFakeTimers({ now, toFake: ['Date'] });
});

it('has nothing to share before a car is saved', async () => {
  expect((await launch()).exportData(true)).toBeNull();
});

it('holds the car, the trips with their marks and every entry', async () => {
  const s = await history();
  expect(file(s.exportData(false))).toMatchObject({
    formatVersion: 2,
    exportedAt: Date.now(),
    tripsWithoutCar: [],
    cars: [
      {
        id: 1,
        removed: false,
        car: { name: 'C 200', bodyType: 'sedan', tankLitres: 50, averageConsumption: 7.2 },
        trips: [
          { id: 1, notMyCar: false, inProgress: false, distanceKm: 20 },
          { id: 2, notMyCar: true, inProgress: false },
          { id: null, notMyCar: false, inProgress: true },
        ],
        fillUps: [
          { litres: 40, full: true },
          { litres: 5, full: false },
        ],
        odometerReadings: [{ km: 1000 }, { km: 1100 }],
        levelReadings: [{ level: 0.5 }],
        dueDates: [{ kind: 'sigorta', day: '2027-03-31', daysBefore: 15 }],
      },
    ],
  });
});

it('gives the fuel engine the same estimate as the app shows', async () => {
  const s = await history();
  const shown = fuelState(s.storedSource.read()).estimate;
  expect(shown.fuel).not.toBeNull();
  for (const withLocations of [false, true]) {
    expect(estimate(file(s.exportData(withLocations)).cars[0])).toEqual(file(shown));
  }
});

it('says when the car stood on the way, so that a fill-up there gives the same estimate', async () => {
  const s = await launch();
  s.saveCar({ name: 'C 200', bodyType: 'sedan', tankLitres: 50, averageConsumption: 7.2 });
  const from = now - 5 * HOUR;
  const until = from + 100_000 + 2 * HOUR;
  // 2 km, two hours standing, then 8 km more.
  const points = drive(from, 51).map((p, i) => ({ ...p, time: p.time + (i > 10 ? 2 * HOUR : 0) }));
  points.forEach((p) => s.tripStore.addPoint(p));
  const endedAt = points.at(-1)!.time;
  s.tripStore.closeOpenPoints({ startedAt: from, endedAt, distanceKm: 10, averageMovingKmh: 72 });
  s.fillUps.add({ time: until - 600_000, litres: 40, full: true });
  const exported = file(s.exportData(false)).cars[0];
  expect(exported.trips[0].stops).toEqual([{ from: from + 100_000, until: until + 10_000 }]);
  expect(estimate(exported)).toEqual(file(fuelState(s.storedSource.read()).estimate));
});

it('has the GPS points only with locations, each with its trip', async () => {
  const s = await history();
  expect(s.exportData(false)).not.toHaveProperty('points');
  const { points } = file(s.exportData(true));
  expect(points).toHaveLength(203);
  expect(points[0]).toEqual({
    tripId: 1,
    time: now - 8 * HOUR,
    latitude: 41,
    longitude: 29,
    accuracy: 5,
    speed: 20,
  });
  expect(points.at(-1)).toMatchObject({ tripId: null });
});

it('has no coordinate anywhere without locations, also after columns are added', async () => {
  const s = await history();
  for (const table of ['car', 'trip', 'fill_up', 'odometer_reading', 'level_reading']) {
    sqlite.exec(`ALTER TABLE ${table} ADD COLUMN latitude REAL DEFAULT 35.111`);
  }
  s.setNotMyCar(2, true); // reads the history again
  const text = JSON.stringify(s.exportData(false));
  expect(text).not.toMatch(/latitude|longitude|35\.111|33\.222|41\.0/i);
});

it('never holds a station question or the latest stop', async () => {
  const s = await history();
  const text = JSON.stringify(s.exportData(true));
  expect(text).not.toMatch(/35\.111|33\.222|question|stoppedAt|dueAt/i);
});

it('holds every car, also a removed one, each with its own entries', async () => {
  const s = await history();
  const { removeCar } = await import('../db/fleet');
  s.tripStore.closeOpenPoints(null);
  s.addCar({ name: 'Golf', bodyType: 'hatchback', tankLitres: 45, averageConsumption: 6 }, 0.25);
  expect(removeCar(1)).toBe(true);
  sqlite.exec(`INSERT INTO trip (startedAt, endedAt, distanceKm, averageMovingKmh, carId)
    VALUES (${now}, ${now + HOUR}, 30, 60, 0)`);
  const data = file(s.exportData(false));
  expect(data.cars).toMatchObject([
    { id: 1, removed: true, car: { name: 'C 200' }, fillUps: [{ litres: 40 }, { litres: 5 }] },
    { id: 2, removed: false, car: { name: 'Golf' }, fillUps: [], levelReadings: [{ level: 0.25 }] },
  ]);
  expect(data.tripsWithoutCar).toMatchObject([{ distanceKm: 30 }]);
});
