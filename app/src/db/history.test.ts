/// <reference types="node" />
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { estimate } from 'fuel-engine';
import { beforeEach, expect, it, vi } from 'vitest';
import { fillPreview } from '../fuel/fillPreview';
import { fuelState } from '../fuel/fuelState';
import type { TripPoint } from '../tracking/trip';
import type { SavedCar } from './rules';

// The real storage code on Node's SQLite, through the few calls of expo-sqlite that it uses.
let sqlite: DatabaseSync;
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

// The recorder keeps its log there, and the driver's choice of drives.
const kv = vi.hoisted(() => new Map<string, string>());
vi.mock('expo-sqlite/kv-store', () => ({
  default: { getItemSync: (key: string) => kv.get(key) ?? null, setItemSync() {}, removeItemSync() {} },
}));

const now = new Date(2026, 11, 23, 12).getTime();
const HOUR = 3_600_000;
const car: SavedCar = {
  name: 'C 200',
  bodyType: 'sedan',
  tankLitres: 50,
  averageConsumption: 7.2,
};

/** Loads the storage as an app launch does, on the database as it is. */
async function launch() {
  vi.resetModules();
  const storage = await import('./history');
  const tracking = await import('../tracking/store');
  const { storedSource } = await import('../fuel/storedSource');
  const vehicles = await import('./fleet');
  return { ...storage, ...tracking, ...vehicles, storedSource };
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

beforeEach(() => {
  sqlite = new DatabaseSync(':memory:');
  kv.clear();
  vi.useFakeTimers({ now, toFake: ['Date'] });
});

it('keeps the trips and points of the drive test app, as trips in your car', async () => {
  // The tables exactly as the drive test app created them.
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS trip (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      startedAt INTEGER NOT NULL,
      endedAt INTEGER NOT NULL,
      distanceKm REAL NOT NULL,
      averageMovingKmh REAL NOT NULL,
      widgetSentAt INTEGER
    );
    CREATE TABLE IF NOT EXISTS trip_point (
      id TEXT PRIMARY KEY,
      tripId INTEGER REFERENCES trip(id),
      time INTEGER NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      accuracy REAL NOT NULL,
      speed REAL NOT NULL
    );
    INSERT INTO trip VALUES (7, 1000, 2000, 12.5, 48, 2500), (8, 500, 600, 3, 30, NULL);
    INSERT INTO trip_point VALUES ('filed', 7, 1000, 41, 29, 5, 20), ('open', NULL, 3000, 41, 29, 5, 20);
  `);
  const first = await launch();
  expect(first.saveCar(car)).toBeNull();
  const trip = { id: 7, startedAt: 1000, endedAt: 2000, distanceKm: 12.5, averageMovingKmh: 48 };
  expect(first.readHistory()?.trips).toEqual([
    { id: 8, startedAt: 500, endedAt: 600, distanceKm: 3, averageMovingKmh: 30, notMyCar: false, missedKm: 0 },
    { ...trip, notMyCar: false, missedKm: 0 },
  ]);
  expect(first.listTrips()).toMatchObject([{ id: 8 }, { ...trip, widgetSentAt: 2500 }]);
  expect(first.tripStore.openPoints().map((p) => p.id)).toEqual(['open']);
  expect(sqlite.prepare('SELECT count(*) AS n FROM trip_point').get()).toEqual({ n: 2 });

  // The next launch changes nothing.
  const second = await launch();
  expect(second.readHistory()).toEqual(first.readHistory());
});

it('undoes an upgrade that fails halfway', async () => {
  sqlite.exec('CREATE TABLE level_reading (id INTEGER)');
  await expect(launch()).rejects.toThrow();
  expect(sqlite.prepare('PRAGMA user_version').get()).toEqual({ user_version: 1 });
  sqlite.exec('DROP TABLE level_reading');
  expect((await launch()).saveCar(car)).toBeNull();
});

it('has no history before a car is saved, and refuses entries until then', async () => {
  const s = await launch();
  expect(s.readHistory()).toBeNull();
  expect(s.fillUps.add({ time: now, litres: 20, full: true })).toBe('noCar');
  expect(s.odometerReadings.add({ time: now, km: 100 })).toBe('noCar');
  expect(s.levelReadings.add({ time: now, level: 0.5 })).toBe('noCar');
});

it('keeps everything for the next launch, ready for the fuel engine', async () => {
  const s = await launch();
  s.saveCar({ ...car, name: ' C 200 ' });
  expect(s.fillUps.add({ time: now, litres: 41.2, full: true })).toBeNull();
  expect(s.fillUps.add({ time: now - HOUR, litres: 10, full: false })).toBeNull();
  expect(s.odometerReadings.add({ time: now, km: 48_210 })).toBeNull();
  expect(s.levelReadings.add({ time: now - 2 * HOUR, level: 0.25 })).toBeNull();

  const history = (await launch()).readHistory()!;
  expect(history).toEqual({
    car,
    trips: [],
    fillUps: [
      { id: 2, time: now - HOUR, litres: 10, full: false },
      { id: 1, time: now, litres: 41.2, full: true },
    ],
    odometerReadings: [{ id: 1, time: now, km: 48_210 }],
    levelReadings: [{ id: 1, time: now - 2 * HOUR, level: 0.25 }],
  });
  expect(estimate(history).fuel?.litres).toBe(50);
});

it('asks to confirm unusual car values and refuses impossible ones', async () => {
  const s = await launch();
  expect(s.saveCar({ ...car, name: ' ' })).toBe('missingName');
  for (const tankLitres of [0, -1, NaN, Infinity])
    expect(s.saveCar({ ...car, tankLitres }, true)).toBe('invalidTank');
  expect(s.saveCar({ ...car, averageConsumption: 0 }, true)).toBe('invalidAverage');
  for (const unusual of [
    { tankLitres: 19.9 },
    { tankLitres: 150.1 },
    { averageConsumption: 1.9 },
    { averageConsumption: 72 },
  ])
    expect(s.saveCar({ ...car, ...unusual })).toBe('unusualValues');
  expect(s.readHistory()).toBeNull();
  expect(s.saveCar({ ...car, averageConsumption: 72 }, true)).toBeNull();
  for (const limits of [
    { tankLitres: 20, averageConsumption: 2 },
    { tankLitres: 150, averageConsumption: 30 },
  ])
    expect(s.saveCar({ ...car, ...limits })).toBeNull();
});

it('changes the car without losing history, but not to a tank too small for a fill-up', async () => {
  const s = await launch();
  s.saveCar(car);
  s.fillUps.add({ time: now, litres: 48, full: true });
  expect(s.saveCar({ ...car, tankLitres: 40 })).toBe('smallerThanFillUp');
  expect(s.readHistory()?.car).toEqual(car);
  expect(s.saveCar({ ...car, tankLitres: 45 })).toBeNull();
  expect(s.readHistory()).toMatchObject({ car: { tankLitres: 45 }, fillUps: [{ litres: 48 }] });
});

it('refuses invalid entries with a reason and saves nothing', async () => {
  const s = await launch();
  s.saveCar(car);
  const fillUp = { time: now, litres: 20, full: false };
  for (const litres of [0, -5, NaN])
    expect(s.fillUps.add({ ...fillUp, litres })).toBe('invalidLitres');
  expect(s.fillUps.add({ ...fillUp, litres: 55.1 })).toBe('moreThanTank');
  expect(s.fillUps.add({ ...fillUp, time: now + 1 })).toBe('futureTime');
  expect(s.fillUps.add({ ...fillUp, time: NaN })).toBe('invalidTime');
  for (const level of [-0.1, 1.1, NaN])
    expect(s.levelReadings.add({ time: now, level })).toBe('invalidLevel');
  expect(s.levelReadings.add({ time: now + 1, level: 1 })).toBe('futureTime');
  expect(s.odometerReadings.add({ time: now + 1, km: 1 })).toBe('futureTime');
  expect(s.odometerReadings.add({ time: now, km: 1.5 })).toBe('invalidKm');
  expect(s.readHistory()).toMatchObject({ fillUps: [], odometerReadings: [], levelReadings: [] });

  expect(s.fillUps.add({ ...fillUp, litres: 55 })).toBeNull(); // 10% over the tank size
  for (const level of [0, 1]) expect(s.levelReadings.add({ time: now, level })).toBeNull();
});

it('fits a km reading between its neighbours, and lets a typing mistake be fixed', async () => {
  const s = await launch();
  s.saveCar(car);
  s.odometerReadings.add({ time: now - 3 * HOUR, km: 48_000 });
  s.odometerReadings.add({ time: now - HOUR, km: 482_100 }); // meant 48210
  expect(s.odometerReadings.add({ time: now, km: 48_300 })).toBe('lowerThanPrevious');
  expect(s.odometerReadings.add({ time: now - 4 * HOUR, km: 48_001 })).toBe('higherThanNext');
  expect(s.odometerReadings.add({ time: now - HOUR, km: 48_210 })).toBe('differentKmAtSameTime');

  // A changed reading is compared with the others, not with itself.
  expect(s.odometerReadings.change(2, { time: now - HOUR, km: 47_999 })).toBe('lowerThanPrevious');
  expect(s.odometerReadings.change(2, { time: now - HOUR, km: 48_210 })).toBeNull();
  expect(s.odometerReadings.add({ time: now, km: 48_300 })).toBeNull();
  expect(s.readHistory()?.odometerReadings.map(({ km }) => km)).toEqual([48_000, 48_210, 48_300]);
});

it('changes and deletes only the chosen entry', async () => {
  const s = await launch();
  s.saveCar(car);
  s.fillUps.add({ time: now - HOUR, litres: 10, full: false });
  s.fillUps.add({ time: now, litres: 20, full: false });
  const changedFillUp = { time: now - 2 * HOUR, litres: 30, full: true };
  expect(s.fillUps.change(1, { ...changedFillUp, litres: 412 })).toBe('moreThanTank');
  expect(s.fillUps.change(9, changedFillUp)).toBe('notFound');
  expect(s.fillUps.change(1, changedFillUp)).toBeNull();
  expect(s.readHistory()?.fillUps).toEqual([
    { id: 1, ...changedFillUp },
    { id: 2, time: now, litres: 20, full: false },
  ]);
  s.fillUps.remove(1);
  expect(s.readHistory()?.fillUps.map(({ id }) => id)).toEqual([2]);
});

it('counts the trip in progress, then the finished one, which can be "not my car"', async () => {
  const s = await launch();
  s.saveCar(car);
  const points = drive(now - HOUR, 51);
  points.forEach(s.tripStore.addPoint);
  const s2 = await launch();
  expect(s2.readHistory()?.trips).toMatchObject([{ id: null, notMyCar: false }]);
  expect(s2.readHistory()?.trips[0].distanceKm).toBeCloseTo(10, 1);

  s2.tripStore.closeOpenPoints({ ...s2.readHistory()!.trips[0] });
  expect(s2.readHistory()?.trips).toMatchObject([{ id: 1, notMyCar: false }]);
  s2.setNotMyCar(1, true);
  expect(s2.readHistory()?.trips).toMatchObject([{ id: 1, notMyCar: true }]);
  expect((await launch()).readHistory()?.trips).toMatchObject([{ id: 1, notMyCar: true }]);
  s2.setNotMyCar(1, false);
  expect(s2.readHistory()?.trips).toMatchObject([{ id: 1, notMyCar: false }]);
});

it('returns the same history until something changes, then tells listeners', async () => {
  const s = await launch();
  const seen: unknown[] = [];
  const stop = s.subscribe(() => seen.push(s.readHistory()));
  s.saveCar(car);
  expect(seen).toHaveLength(1);
  expect(s.readHistory()).toBe(seen[0]);
  s.fillUps.add({ time: now, litres: 0, full: false }); // refused
  expect(s.readHistory()).toBe(seen[0]);
  s.fillUps.add({ time: now, litres: 5, full: false });
  expect(seen[1]).toMatchObject({ fillUps: [{ litres: 5 }] });

  // While driving, at most once a minute.
  const [first, second, third] = drive(now, 3);
  s.tripStore.addPoint(first);
  vi.setSystemTime(now + 59_000);
  s.tripStore.addPoint(second);
  expect(seen).toHaveLength(3);
  vi.setSystemTime(now + 60_000);
  s.tripStore.addPoint(third);
  expect(seen).toHaveLength(4);
  // Also when the phone's clock was moved back.
  vi.setSystemTime(now - HOUR);
  s.tripStore.addPoint(drive(now - HOUR, 1)[0]);
  expect(seen).toHaveLength(5);
  s.tripStore.closeOpenPoints(null);
  expect(seen).toHaveLength(6);
  stop();
  s.fillUps.remove(1);
  expect(seen).toHaveLength(6);
});

it('keeps saving trips and telling the others when a listener fails', async () => {
  const s = await launch();
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const other = vi.fn();
  s.subscribe(() => {
    throw new Error('broken screen');
  });
  s.subscribe(other);
  expect(() => s.tripStore.closeOpenPoints(null)).not.toThrow();
  expect(other).toHaveBeenCalledOnce();
  expect(log).toHaveBeenCalledOnce();
  log.mockRestore();
});

it('gives the screens an estimate that follows every change and survives a restart', async () => {
  const s = await launch();
  s.saveCar(car);
  const source = s.storedSource;
  const litres = () => fuelState(source.read()).estimate.fuel?.litres;
  const listener = vi.fn();
  const stop = source.subscribe(listener);
  expect(litres()).toBeUndefined();

  expect(source.addFillUp({ time: now - HOUR, litres: 56, full: true })).toBe('moreThanTank');
  expect(listener).not.toHaveBeenCalled();
  expect(source.addFillUp({ time: now - HOUR, litres: 40, full: true })).toBeNull();
  expect(source.addOdometerReading({ time: now - HOUR, km: 1000 })).toBeNull();
  expect(listener).toHaveBeenCalledTimes(2);
  expect(litres()).toBe(50);

  // A trip counts while it is in progress, and gets its id when it finishes.
  drive(now - HOUR / 2, 51).forEach((p) => s.tripStore.addPoint(p));
  const { trips } = fuelState(source.read());
  expect(trips).toMatchObject([{ id: null, distanceKm: expect.closeTo(10), excluded: false }]);
  s.tripStore.closeOpenPoints({ ...trips[0] });
  const driven = litres()!;
  expect(driven).toBeLessThan(50);
  source.setNotMyCar(1, true);
  expect(litres()).toBe(50);
  source.setNotMyCar(1, false);
  stop();

  const next = (await launch()).storedSource;
  expect(fuelState(next.read()).estimate.fuel?.litres).toBe(driven);
});

it('knows the level from the first full fill-up of a new car, not from a partial one', async () => {
  const s = await launch();
  s.saveCar(car);
  const state = () => fuelState(s.storedSource.read());
  expect(state()).toMatchObject({ estimate: { fuel: null }, updatedAt: null });

  s.storedSource.addFillUp({ time: now - HOUR, litres: 10, full: false });
  expect(state()).toMatchObject({ estimate: { fuel: null }, updatedAt: now - HOUR });

  s.storedSource.addFillUp({ time: now, litres: 20, full: true });
  expect(state().estimate.fuel).toMatchObject({ litres: 50, rangeKm: 690 });
});

it('gives a new car with a level the matching litres, also after a restart', async () => {
  const s = await launch();
  expect(s.saveCarAndLevel(car, 0.25)).toBeNull();
  expect(fuelState(s.storedSource.read()).estimate.fuel?.litres).toBe(12.5);
  const next = await launch();
  expect(next.readHistory()?.levelReadings).toEqual([{ id: 1, time: now, level: 0.25 }]);
  expect(fuelState(next.storedSource.read()).estimate.fuel?.litres).toBe(12.5);
});

it('leaves the level unknown without a choice, until one is entered later', async () => {
  const s = await launch();
  expect(s.saveCarAndLevel(car, null)).toBeNull();
  const fuel = () => fuelState(s.storedSource.read()).estimate.fuel;
  expect(fuel()).toBeNull();
  expect(s.readHistory()?.levelReadings).toEqual([]);

  expect(s.saveCarAndLevel(car, 0)).toBeNull(); // "Boş"
  expect(fuel()).toMatchObject({ litres: 0, rangeKm: 0 });
});

it('keeps the level for after the unusual values are confirmed', async () => {
  const s = await launch();
  const unusual = { ...car, tankLitres: 200 };
  expect(s.saveCarAndLevel(unusual, 0.5)).toBe('unusualValues');
  expect(s.readHistory()).toBeNull();
  expect(s.saveCarAndLevel(unusual, 0.5, true)).toBeNull();
  expect(fuelState(s.storedSource.read()).estimate.fuel?.litres).toBe(100);
});

it('says so when only the car could be saved, and saving again adds one reading', async () => {
  const s = await launch();
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  sqlite.exec(`CREATE TRIGGER full_disk BEFORE INSERT ON level_reading
    BEGIN SELECT RAISE(ABORT, 'disk full'); END`);
  expect(s.saveCarAndLevel(car, 0.5)).toBe('levelNotSaved');
  expect(s.readHistory()).toMatchObject({ car, levelReadings: [] });

  sqlite.exec('DROP TRIGGER full_disk');
  expect(s.saveCarAndLevel(car, 0.5)).toBeNull();
  expect(s.readHistory()?.levelReadings).toHaveLength(1);
  log.mockRestore();
});

it('keeps existing records separate when adding vehicles and changing the active car', async () => {
  const s = await launch();
  s.saveCar(car);
  s.odometerReadings.add({ time: now, km: 100000 });
  s.fillUps.add({ time: now, litres: 40, full: true });
  expect(s.addCar({ ...car, name: 'Polo', tankLitres: 30 }, 0.5)).toBeNull();
  expect(s.readHistory()?.fillUps).toEqual([]);
  expect(s.readHistory()?.levelReadings[0].level).toBe(0.5);
  expect(s.odometerReadings.add({ time: now, km: 12 })).toBeNull();
  s.fillUps.remove(1);
  expect(s.odometerReadings.change(1, { time: now, km: 12 })).toBe('notFound');
  expect(s.addCar({ ...car, name: 'Golf' }, null)).toBeNull();
  expect(s.cars()).toHaveLength(3);
  s.selectCar(1);
  const again = await launch();
  expect(again.readHistory()?.fillUps[0].litres).toBe(40);
  expect(again.readHistory()?.odometerReadings[0].km).toBe(100000);
  expect(again.loadHistory(2)?.odometerReadings[0].km).toBe(12);
  expect(again.loadHistory(3)?.levelReadings).toEqual([]);
});

const finished = { startedAt: now - HOUR, endedAt: now, distanceKm: 10, averageMovingKmh: 40 };
it('keeps an unknown drive apart from every car until the driver says which it was', async () => {
  const s = await launch();
  s.saveCar(car);
  s.addCar({ ...car, name: 'Golf' }, null);
  s.setRouteReader(() => {
    throw Error('unavailable');
  });
  drive(now - HOUR, 6).forEach(s.tripStore.addPoint);
  expect(s.fleet().riding).toBe(0);
  s.tripStore.closeOpenPoints(finished);
  expect(s.pending()).toMatchObject([{ id: 1 }]);
  expect(s.lastUnknown()).toMatchObject({ id: 1 });
  expect(s.unknownTrips()).toMatchObject([{ id: 1, unknown: true, excluded: true, fuelLitres: 0 }]);
  expect(s.loadHistory(1)?.trips).toHaveLength(0);
  expect(s.readHistory()?.trips).toHaveLength(0);
  s.assignTrip(1, 1);
  expect(s.pending()).toHaveLength(0);
  expect(s.unknownTrips()).toHaveLength(0);
  expect(s.readHistory()?.trips).toHaveLength(0);
  expect(s.loadHistory(1)?.trips).toMatchObject([{ id: 1, notMyCar: false }]);
});
it('adds the start that was missed since the same car was parked, live and once saved', async () => {
  const s = await launch();
  s.saveCar(car);
  const { summariseTrip } = await import('../tracking/trip');
  const save = (points: TripPoint[]) => {
    points.forEach(s.tripStore.addPoint);
    s.tripStore.closeOpenPoints(summariseTrip(points, s.tripStore.parked()));
  };
  const further = (points: TripPoint[], km: number) =>
    points.map((p) => ({ ...p, latitude: p.latitude + km / 111.195 }));
  save(drive(now - 5 * HOUR, 21)); // 4 km
  const second = further(drive(now - 3 * HOUR, 21), 5); // begins 1 km after that end
  second.forEach(s.tripStore.addPoint);
  expect(s.readHistory()?.trips[1].distanceKm).toBeCloseTo(5, 1);
  s.tripStore.closeOpenPoints(summariseTrip(second, s.tripStore.parked()));
  expect(s.readHistory()?.trips[1].distanceKm).toBeCloseTo(5, 1);
  expect(s.readHistory()?.trips[1].missedKm).toBeCloseTo(1, 1);

  // Given to another car, it no longer began where the first one stood.
  s.addCar({ ...car, name: 'Golf' }, null);
  s.assignTrip(2, 2);
  expect(s.loadHistory(2)?.trips[0]).toMatchObject({ missedKm: 0 });
  expect(s.loadHistory(2)?.trips[0].distanceKm).toBeCloseTo(4, 1);
  // The first car still stands where its own last trip ended, 4 km from the first start.
  s.selectCar(1);
  s.chooseNext(1);
  save(further(drive(now - HOUR, 21), 5.5));
  expect(s.loadHistory(1)?.trips[1].missedKm).toBeCloseTo(1.5, 1);
  // Given back, also as a trip of another car first, the second trip is measured as before.
  s.assignTrip(2, 1);
  s.setNotMyCar(2, true);
  s.setNotMyCar(2, false);
  expect(s.loadHistory(1)?.trips[1].distanceKm).toBeCloseTo(5, 1);
});
it('measures a missed start from where the phone was, when the car was moved without it', async () => {
  const s = await launch();
  s.saveCar(car);
  const { summariseTrip } = await import('../tracking/trip');
  const save = (points: TripPoint[]) => {
    points.forEach(s.tripStore.addPoint);
    s.tripStore.closeOpenPoints(summariseTrip(points, s.tripStore.parked()));
  };
  const at = (time: number, points: number, km: number) =>
    drive(time, points).map((p) => ({ ...p, latitude: p.latitude + km / 111.195 }));
  save(at(now - 9 * HOUR, 11, 0)); // the first car ends at 2 km
  s.addCar({ ...car, name: 'Golf' }, null);
  s.chooseNext(2);
  save(at(now - 5 * HOUR, 11, 1.5)); // the phone comes home in the other car, to 3.5 km
  s.selectCar(1);
  s.chooseNext(1);
  save(at(now - HOUR, 21, 3.8)); // 1.8 km from where the first car is thought to be
  expect(s.loadHistory(1)?.trips[1].missedKm).toBeCloseTo(0.3, 2);
  // Given to a car that was never driven, nothing is known.
  s.addCar({ ...car, name: 'Polo' }, null);
  s.assignTrip(3, 3);
  expect(s.loadHistory(3)?.trips[0].missedKm).toBe(0);
});
it('counts an unknown drive in progress for no car', async () => {
  const s = await launch();
  s.saveCar(car);
  s.addCar({ ...car, name: 'Golf' }, null);
  drive(now - HOUR, 100).forEach(s.tripStore.addPoint);
  expect(s.unknownTrips()).toMatchObject([{ id: null }]);
  expect(s.loadHistory(2)?.trips).toHaveLength(0);
  expect(s.loadHistory(1)?.trips).toHaveLength(0);
});
it('takes back what an earlier version guessed, and nothing the driver chose', async () => {
  const s = await launch();
  s.saveCar(car);
  s.addCar({ ...car, name: 'Golf' }, null);
  drive(now - HOUR, 6).forEach(s.tripStore.addPoint);
  s.tripStore.closeOpenPoints(finished);
  drive(now, 6).forEach(s.tripStore.addPoint);
  s.tripStore.closeOpenPoints(finished);
  sqlite.exec('UPDATE trip SET carId=2, guessed=(id=1); PRAGMA user_version = 12');
  const again = await launch();
  expect(again.pending()).toMatchObject([{ id: 1 }]);
  expect(again.loadHistory(2)?.trips).toMatchObject([{ id: 2 }]);
  again.assignTrip(1, 1);
  expect(again.pending()).toHaveLength(0);
  expect(again.loadHistory(1)?.trips).toHaveLength(1);
});
it('pins the audio route at the first point even if disconnected or relaunched', async () => {
  const s = await launch();
  s.saveCar(car);
  s.addCar({ ...car, name: 'Golf' }, null);
  const device = { name: 'CarPlay', uid: 'one' };
  s.pairRoute(1, device);
  s.setRouteReader(() => device);
  s.tripStore.addPoint(drive(now - HOUR, 1)[0]);
  expect(s.fleet().riding).toBe(1);
  const again = await launch();
  again.setRouteReader(() => null);
  again.tripStore.addPoint(drive(now - HOUR, 2)[1]);
  again.tripStore.closeOpenPoints(finished);
  expect(again.loadHistory(1)?.trips).toHaveLength(1);
  expect(again.loadHistory(2)?.trips).toHaveLength(0);
  expect(again.pending()).toHaveLength(0);
});
it('asks nothing about the only car', async () => {
  const s = await launch();
  s.saveCar(car);
  s.tripStore.addPoint(drive(now - HOUR, 1)[0]);
  s.tripStore.closeOpenPoints(finished);
  expect(s.pending()).toHaveLength(0);
  expect(s.readHistory()?.trips).toHaveLength(1);
});
it('measures the missed start of an unknown drive from where the phone was', async () => {
  const s = await launch();
  s.saveCar(car);
  drive(now - 5 * HOUR, 11).forEach(s.tripStore.addPoint); // ends at 2 km
  s.tripStore.closeOpenPoints({ ...finished, startedAt: now - 5 * HOUR, endedAt: now - 5 * HOUR + 100_000 });
  s.addCar({ ...car, name: 'Golf' }, null);
  s.tripStore.addPoint(drive(now - HOUR, 1)[0]);
  expect(s.fleet().riding).toBe(0);
  expect(s.tripStore.parked()?.latitude).toBeCloseTo(41 + 2 / 111.195, 5);
});
it('deletes a trip without a car together with its points, but none of a car', async () => {
  const s = await launch();
  s.saveCar(car);
  s.addCar({ ...car, name: 'Golf' }, null);
  for (const at of [now - 2 * HOUR, now - HOUR]) {
    drive(at, 6).forEach(s.tripStore.addPoint);
    s.tripStore.closeOpenPoints({ ...finished, startedAt: at, endedAt: at + 50_000 });
  }
  s.assignTrip(1, 1);
  s.deleteUnknownTrip(1);
  s.deleteUnknownTrip(2);
  expect(s.pending()).toHaveLength(0);
  expect(s.loadHistory(1)?.trips).toHaveLength(1);
  expect(sqlite.prepare('SELECT DISTINCT tripId FROM trip_point').all()).toEqual([{ tripId: 1 }]);
});
it('wants only drives of a paired car once the driver chose that', async () => {
  const s = await launch();
  s.saveCar(car);
  expect(s.tripStore.unwanted()).toBe(false);
  kv.set('onlyPairedCars', '1');
  s.tripStore.addPoint(drive(now, 1)[0]); // the only car, but it isn't connected
  expect(s.tripStore.unwanted()).toBe(true);
  expect(s.unknownTrips()).toHaveLength(0);
  s.tripStore.closeOpenPoints(null);
  const device = { name: 'BMW', uid: 'one' };
  s.pairRoute(1, device);
  s.setRouteReader(() => device);
  s.tripStore.addPoint(drive(now, 1)[0]);
  expect(s.fleet().riding).toBe(1);
  expect(s.tripStore.unwanted()).toBe(false);
});
it('honors manual choice once over a paired device, and does not reuse it', async () => {
  const s = await launch();
  s.saveCar(car);
  s.addCar({ ...car, name: 'Golf' }, null);
  const device = { name: 'BT', uid: 'one' };
  s.pairRoute(1, device);
  s.setRouteReader(() => device);
  s.chooseNext(2);
  s.tripStore.addPoint(drive(now - HOUR, 1)[0]);
  expect(s.fleet().riding).toBe(2);
  s.tripStore.closeOpenPoints(finished);
  expect(s.fleet().nextCar).toBeNull();
  s.tripStore.addPoint(drive(now, 1)[0]);
  expect(s.fleet().riding).toBe(1);
});

it('upgrades an existing v3 car, its open trip and fuel records without moving them to a new car', async () => {
  sqlite.exec(`CREATE TABLE car(id INTEGER PRIMARY KEY CHECK(id=1),name TEXT,bodyType TEXT,tankLitres REAL,averageConsumption REAL);
 INSERT INTO car VALUES(1,'Mercedes','sedan',59,6.8);
 CREATE TABLE fill_up(id INTEGER PRIMARY KEY,time INTEGER,litres REAL,full INTEGER,answersQuestion INTEGER);
 INSERT INTO fill_up VALUES(7,10,29.5,0,0);
 CREATE TABLE odometer_reading(id INTEGER PRIMARY KEY,time INTEGER,km INTEGER);
 CREATE TABLE level_reading(id INTEGER PRIMARY KEY,time INTEGER,level REAL);
 CREATE TABLE trip(id INTEGER PRIMARY KEY,startedAt INTEGER,endedAt INTEGER,distanceKm REAL,averageMovingKmh REAL,notMyCar INTEGER);
 CREATE TABLE trip_point(id TEXT,tripId INTEGER,time INTEGER,latitude REAL,longitude REAL,accuracy REAL,speed REAL);
 INSERT INTO trip_point VALUES('p',NULL,1,41,29,5,20);
 CREATE TABLE station_question(id INTEGER PRIMARY KEY,stoppedAt INTEGER);
 PRAGMA user_version=3;`);
  const s = await launch();
  expect(s.fleet()).toMatchObject({ active: 1, riding: 1 });
  expect(s.readHistory()?.car.name).toBe('Mercedes');
  s.addCar({ ...car, name: 'Golf' }, null);
  expect(s.readHistory()?.fillUps).toHaveLength(0);
  expect(s.loadHistory(1)?.fillUps).toEqual([{ id: 7, time: 10, litres: 29.5, full: false }]);
});

it('resolves a late car connection once, without moving a pinned trip', async () => {
  const s = await launch();
  s.saveCar(car);
  s.addCar({ ...car, name: 'Golf' }, null);
  s.tripStore.addPoint(drive(now, 1)[0]);
  expect(s.fleet().riding).toBe(0);
  s.resolvePendingDrive(1, now + 30000);
  expect(s.fleet().riding).toBe(1);
  s.resolvePendingDrive(2, now + 40000);
  expect(s.fleet().riding).toBe(1);
});
it('keeps an older unassigned trip for manual review', async () => {
  const s = await launch();
  s.saveCar(car);
  s.addCar({ ...car, name: 'Golf' }, null);
  s.tripStore.addPoint(drive(now, 1)[0]);
  s.resolvePendingDrive(1, now + 121000);
  expect(s.fleet().riding).toBe(0);
});

it('removes the active car, its pairing and next drive choice but preserves its history', async () => {
  const s = await launch();
  s.saveCar(car);
  s.addCar({ ...car, name: 'Golf' }, 0.5);
  s.pairRoute(2, { uid: 'usb', name: 'USB' });
  s.chooseNext(2);
  expect(s.removeCar(2)).toBe(true);
  expect(s.cars().map((v) => v.id)).toEqual([1]);
  expect(s.fleet()).toMatchObject({ active: 1, nextCar: null });
  expect(s.bindings()).toEqual([]);
  expect(s.loadHistory(2)).toBeNull();
  s.restoreCar(2);
  expect(s.readHistory()?.levelReadings[0].level).toBe(0.5);
});
it('last car removal leaves a clean setup without overwriting archived records', async () => {
  const s = await launch();
  s.saveCar(car);
  expect(s.removeCar(1)).toBe(true);
  expect(s.readHistory()).toBeNull();
  expect(s.saveCar({ ...car, name: 'Second' })).toBeNull();
  expect(s.cars()).toEqual([{ id: 2, name: 'Second' }]);
  expect(s.removedCars()).toEqual([{ id: 1, name: car.name }]);
  s.restoreCar(1);
  expect(s.readHistory()?.car.name).toBe(car.name);
});
it('refuses removal of a car while recording its drive', async () => {
  const s = await launch();
  s.saveCar(car);
  s.tripStore.addPoint(drive(now, 1)[0]);
  expect(s.removeCar(1)).toBe(false);
  expect(s.fleet().riding).toBe(1);
});

it('adds no car when its level can’t be saved, so trying again adds only one', async () => {
  const s = await launch();
  s.saveCar(car);
  sqlite.exec(
    "CREATE TRIGGER no_level BEFORE INSERT ON level_reading BEGIN SELECT RAISE(ABORT, 'full'); END",
  );
  expect(() => s.addCar({ ...car, name: 'Golf' }, 0.5)).toThrow();
  sqlite.exec('DROP TRIGGER no_level');
  expect(s.addCar({ ...car, name: 'Golf' }, 0.5)).toBeNull();
  expect(s.cars().map((c) => c.name)).toEqual(['C 200', 'Golf']);
});

it('changes and removes a level reading, and the estimate follows', async () => {
  const s = await launch();
  s.saveCar(car);
  expect(s.levelReadings.add({ time: now - HOUR, level: 0.8 })).toBeNull();
  const litresLeft = () => estimate(s.readHistory()!).fuel?.litres;
  expect(s.levelReadings.change(1, { time: now - 2 * HOUR, level: 0.3 })).toBeNull();
  expect(s.readHistory()?.levelReadings).toEqual([{ id: 1, time: now - 2 * HOUR, level: 0.3 }]);
  expect(litresLeft()).toBe(15);
  expect(s.levelReadings.change(1, { time: now + 1, level: 0.3 })).toBe('futureTime');
  expect(s.levelReadings.change(2, { time: now, level: 0.3 })).toBe('notFound');
  s.levelReadings.remove(1);
  expect(s.readHistory()?.levelReadings).toEqual([]);
  expect(litresLeft()).toBeUndefined();
});

it('lets the fuel page change and remove a fill-up through its history source', async () => {
  const s = await launch();
  s.saveCar(car);
  s.fillUps.add({ time: now - HOUR, litres: 20, full: false });
  expect(s.storedSource.read().fillUps[0].id).toBe(1);
  const changed = { time: now - HOUR, litres: 25, full: true };
  expect(s.storedSource.changeFillUp?.(1, changed)).toBeNull();
  expect(s.readHistory()?.fillUps).toEqual([{ id: 1, ...changed }]);
  s.storedSource.removeFillUp?.(1);
  expect(s.readHistory()?.fillUps).toEqual([]);
});

it('saves a level corrected for a purchase just before it, whatever its date becomes', async () => {
  const s = await launch();
  s.saveCar(car);
  const source = s.storedSource;
  // Dated back after the level was chosen.
  const fillUp = { time: now - HOUR, litres: 20, full: false };
  expect(fillPreview(source.read(), fillUp, 0.1)).toMatchObject({ litres: 25, rangeKm: 350 });
  expect(source.addFillUp(fillUp, 0.1)).toBeNull();
  expect(fuelState(source.read()).estimate.fuel).toMatchObject({ litres: 25, rangeKm: 350 });
  expect(s.readHistory()?.levelReadings).toEqual([{ id: 1, time: now - HOUR - 1, level: 0.1 }]);
});

it('saves the purchase and its corrected level both or neither', async () => {
  const s = await launch();
  s.saveCar(car);
  const { addFillUp } = s.storedSource;
  const fillUp = { time: now, litres: 20, full: false };
  expect(addFillUp(fillUp, 1.2)).toBe('invalidLevel');
  expect(addFillUp({ ...fillUp, litres: 0 }, 0.1)).toBe('invalidLitres');
  expect(addFillUp({ ...fillUp, time: now + 1 }, 0.1)).toBe('futureTime');
  for (const table of ['level_reading', 'fill_up']) {
    sqlite.exec(`CREATE TRIGGER full_disk BEFORE INSERT ON ${table}
      BEGIN SELECT RAISE(ABORT, 'disk full'); END`);
    expect(() => addFillUp(fillUp, 0.1)).toThrow();
    sqlite.exec('DROP TRIGGER full_disk');
  }
  expect(s.readHistory()).toMatchObject({ fillUps: [], levelReadings: [] });
});

/** 20 km, two hours standing with the engine off, then 100 km more on the same road. */
const out = now - 5 * HOUR;
const onward = out + 1_000_000 + 2 * HOUR;
const stopOnTheWay = [
  drive(out, 101),
  drive(onward, 501).map((p) => ({ ...p, latitude: p.latitude + 20 / 111.195 })),
];
const fillUpWhileStanding = { time: onward - 300_000, litres: 30, full: true };

/** Records the drives, as one trip when the phone stays in the car between them. */
async function record(drives: TripPoint[][], stayInCar: boolean, arrive = true) {
  const s = await launch();
  s.saveCar(car);
  const { TripRecorder } = await import('../tracking/recorder');
  let inCar = stayInCar;
  const recorder = new TripRecorder(
    s.tripStore,
    () => {},
    () => inCar,
  );
  drives.forEach((points, i) => {
    recorder.motion(true, points[0]);
    points.forEach((p) => recorder.point(p));
    if (i === drives.length - 1) {
      if (!arrive) return;
      inCar = false;
    }
    recorder.motion(false, points.at(-1)!);
  });
  s.fillUps.add(fillUpWhileStanding);
  return s;
}

it('counts the fuel of a trip with a long stop as that of the two drives it was', async () => {
  const apart = (await record(stopOnTheWay, false)).readHistory()!;
  expect(apart.trips).toHaveLength(2);
  expect(estimate(apart).fuel?.litres).toBeCloseTo(43.88, 2); // 100 km on the highway since

  sqlite = new DatabaseSync(':memory:');
  const s = await record(stopOnTheWay, true);
  const held = s.readHistory()!;
  expect(held.trips).toHaveLength(1);
  expect(held.trips[0]).toMatchObject({ stops: [{ from: out + 1_000_000, until: onward }] });
  expect(estimate(held).fuel?.litres).toBeCloseTo(43.88, 2);
  // The same after a restart.
  expect((await launch()).readHistory()).toEqual(held);
});

it('knows the stop of the trip in progress too', async () => {
  const history = (await record(stopOnTheWay, true, false)).readHistory()!;
  expect(history.trips).toMatchObject([
    { id: null, stops: [{ from: out + 1_000_000, until: onward }] },
  ]);
  expect(estimate(history).fuel?.litres).toBeCloseTo(43.88, 2);
});

it('finds the stop of an old trip once something was entered during it', async () => {
  const s = await record(stopOnTheWay, true);
  s.fillUps.remove(1);
  vi.setSystemTime(now + 30 * 24 * HOUR);
  const later = await launch();
  expect(later.readHistory()?.trips[0].stops).toBeUndefined(); // it changes nothing
  later.fillUps.add(fillUpWhileStanding);
  expect(estimate(later.readHistory()!).fuel?.litres).toBeCloseTo(43.88, 2);
});
