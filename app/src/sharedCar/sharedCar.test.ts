/// <reference types="node" />
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { beforeEach, expect, it, vi } from 'vitest';
import type { CarFile } from './carFile';

// Two phones: each has its own database and settings, with the app's real storage code on them.
type Phone = { sqlite: DatabaseSync; kept: Map<string, string> };
let phone: Phone;
vi.mock('expo-sqlite', () => ({
  openDatabaseSync: () => ({
    execSync: (sql: string) => phone.sqlite.exec(sql),
    getAllSync: (sql: string, params: SQLInputValue[] = []) =>
      phone.sqlite.prepare(sql).all(...params),
    getFirstSync: (sql: string, params: SQLInputValue[] = []) =>
      phone.sqlite.prepare(sql).get(...params) ?? null,
    runSync(sql: string, params: SQLInputValue[] = []) {
      const { changes, lastInsertRowid } = phone.sqlite.prepare(sql).run(...params);
      return { changes, lastInsertRowId: lastInsertRowid };
    },
    withTransactionSync(task: () => void) {
      phone.sqlite.exec('BEGIN');
      try {
        task();
        phone.sqlite.exec('COMMIT');
      } catch (error) {
        phone.sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  }),
}));
vi.mock('expo-sqlite/kv-store', () => ({
  default: {
    getItemSync: (key: string) => phone.kept.get(key) ?? null,
    setItemSync: (key: string, value: string) => phone.kept.set(key, value),
  },
}));

const now = Date.now();
const HOUR = 3_600_000;
const ADDRESS = '00:12:6F:15:41:33';
const golf = { name: 'Golf', bodyType: 'hatchback', tankLitres: 50, averageConsumption: 6 } as const;

const newPhone = (): Phone => ({ sqlite: new DatabaseSync(':memory:'), kept: new Map() });

/** The app on one of the phones. */
async function on(which: Phone) {
  phone = which;
  vi.resetModules();
  const history = await import('../db/history');
  const fleet = await import('../db/fleet');
  const { tripStore, listTrips } = await import('../tracking/store');
  const { emptyTables } = await import('../db/deleteAll');
  const { readCarFile } = await import('./carFile');
  const merge = await import('./merge');
  return {
    ...history,
    ...fleet,
    ...merge,
    tripStore,
    listTrips,
    emptyTables,
    /** The file as it arrives, after it was text. */
    send: (carId = 1) => JSON.stringify(merge.carFile(carId)),
    receive(text: string, into?: number) {
      const file = readCarFile(text, Date.now()) as CarFile;
      return merge.mergeCar(file, into ?? merge.findCar(file).same?.id, Date.now());
    },
  };
}
type App = Awaited<ReturnType<typeof on>>;

function drive(app: App, startedAt: number, km = 10, minutes = 20) {
  const endedAt = startedAt + minutes * 60_000;
  for (const time of [startedAt, endedAt])
    app.tripStore.addPoint({
      id: `${startedAt}-${time}`,
      time,
      latitude: 35.123456,
      longitude: 33.987654,
      accuracy: 5,
      speed: 20,
    });
  app.tripStore.closeOpenPoints({ startedAt, endedAt, distanceKm: km, averageMovingKmh: 40 });
}

let mine: Phone, theirs: Phone;
beforeEach(() => {
  mine = newPhone();
  theirs = newPhone();
});

/** My car with a pairing, a fill-up, a km entry and a drive, as a file. */
async function shared() {
  const app = await on(mine);
  app.saveCar(golf);
  app.pairRoute(1, { uid: ADDRESS, name: 'VW BT' });
  app.fillUps.add({ time: now - 10 * HOUR, litres: 40, full: true });
  app.odometerReadings.add({ time: now - 10 * HOUR, km: 1000 });
  drive(app, now - 8 * HOUR);
  return app.send();
}

it('goes on with the car on a second phone, which then knows its Bluetooth', async () => {
  const file = await shared();
  const app = await on(theirs);
  expect(app.receive(file)).toEqual({ carId: 1, added: 3 });
  expect(app.readHistory()).toMatchObject({
    car: golf,
    trips: [{ distanceKm: 10 }],
    fillUps: [{ litres: 40, full: true }],
    odometerReadings: [{ km: 1000 }],
  });
  expect(app.bindings()).toEqual([{ uid: ADDRESS, name: 'VW BT', carId: 1 }]);
});

it('has no route, place or due date in the file', async () => {
  const file = await shared();
  expect(file).not.toMatch(/35\.1|33\.9|latitude|longitude|place|day/i);
});

it('leaves out sound systems without a Bluetooth address', async () => {
  const app = await on(mine);
  app.saveCar(golf);
  app.pairRoute(1, { uid: 'USB', name: 'USB' });
  expect(app.carFile(1)?.soundSystems).toEqual([]);
});

it('keeps the car’s uid when the car is changed', async () => {
  const app = await on(mine);
  app.saveCar(golf);
  const { uid } = app.carFile(1)!;
  expect(uid).toMatch(/^[0-9a-f]{32}$/);
  app.saveCar({ ...golf, name: 'Araba' });
  expect(app.carFile(1)).toMatchObject({ uid, car: { name: 'Araba' } });
});

it('changes nothing when a file is read twice', async () => {
  const file = await shared();
  const app = await on(theirs);
  app.receive(file);
  const before = app.send();
  expect(app.receive(file)).toEqual({ carId: 1, added: 0 });
  expect(app.send()).toBe(before);
  expect(app.cars()).toHaveLength(1);
});

it('brings both drivers’ entries together, in both directions', async () => {
  const file = await shared();
  let app = await on(theirs);
  app.receive(file);
  drive(app, now - 5 * HOUR, 25);
  app.fillUps.add({ time: now - 4 * HOUR, litres: 12, full: false });
  const back = app.send();
  const theirHistory = app.readHistory()!;
  app = await on(mine);
  expect(app.receive(back)?.added).toBe(2);
  expect(app.readHistory()!.trips.map((trip) => trip.distanceKm)).toEqual([10, 25]);
  expect(app.readHistory()!.fillUps.map((fillUp) => fillUp.litres)).toEqual(
    theirHistory.fillUps.map((fillUp) => fillUp.litres),
  );
});

it('takes a later correction and a deletion, and never brings a deleted entry back', async () => {
  const file = await shared();
  let app = await on(theirs);
  app.receive(file);
  const { fillUps, odometerReadings } = app.readHistory()!;
  await new Promise((resolve) => setTimeout(resolve, 5));
  app.fillUps.change(fillUps[0].id, { time: now - 10 * HOUR, litres: 35, full: true });
  app.odometerReadings.remove(odometerReadings[0].id);
  const back = app.send();
  app.receive(file); // the old file once more
  expect(app.readHistory()).toMatchObject({ fillUps: [{ litres: 35 }], odometerReadings: [] });
  app = await on(mine);
  app.receive(back);
  expect(app.readHistory()).toMatchObject({ fillUps: [{ litres: 35 }], odometerReadings: [] });
});

it('counts a drive and a purchase once when both phones have them', async () => {
  const file = await shared();
  const app = await on(theirs);
  app.saveCar({ ...golf, name: 'Bizim Golf' });
  drive(app, now - 8 * HOUR + 60_000, 10.2);
  app.fillUps.add({ time: now - 10 * HOUR + 5 * 60_000, litres: 40, full: true });
  expect(app.receive(file, 1)?.added).toBe(1); // the km entry
  expect(app.readHistory()).toMatchObject({ trips: [{ distanceKm: 10.2 }], fillUps: [{}] });
});

it('finds a car that was entered separately by its Bluetooth, and makes the two one', async () => {
  const file = await shared();
  const app = await on(theirs);
  app.saveCar({ ...golf, name: 'Bizim Golf' });
  const { readCarFile } = await import('./carFile');
  const read = readCarFile(file, now) as CarFile;
  expect(app.findCar(read)).toEqual({});
  app.pairRoute(1, { uid: ADDRESS, name: 'VW BT' });
  expect(app.findCar(read)).toEqual({ alike: { id: 1, name: 'Bizim Golf' } });
  app.receive(file, 1);
  expect(app.findCar(read)).toEqual({ same: { id: 1, name: 'Bizim Golf' } });
  expect(app.readHistory()?.car.name).toBe('Bizim Golf');
});

it('adds the car beside the driver’s own, and leaves the open car and its pairing alone', async () => {
  const file = await shared();
  const app = await on(theirs);
  app.saveCar({ ...golf, name: 'Kia' });
  app.pairRoute(1, { uid: ADDRESS, name: 'Kia' });
  app.receive(file);
  expect(app.cars().map((car) => car.name)).toEqual(['Kia', 'Golf']);
  expect(app.fleet().active).toBe(1);
  expect(app.bindings()).toEqual([{ uid: ADDRESS, name: 'Kia', carId: 1 }]);
});

it('brings a removed car back', async () => {
  const file = await shared();
  const app = await on(theirs);
  app.receive(file);
  app.removeCar(1);
  expect(app.receive(file)).toEqual({ carId: 1, added: 0 });
  expect(app.fleet().active).toBe(1);
  expect(app.bindings()).toHaveLength(1);
});

it('keeps a drive whose route is here, also when the other phone gave it to another car', async () => {
  const file = await shared();
  let app = await on(theirs);
  app.receive(file);
  app.addCar({ ...golf, name: 'Kia' }, null);
  app.assignTrip(1, 2);
  expect(app.loadHistory(2)?.trips).toMatchObject([{ distanceKm: 10 }]);
  app.receive(file);
  expect(app.loadHistory(1)?.trips).toEqual([]);
  const back = app.send();
  app = await on(mine);
  app.receive(back);
  expect(app.readHistory()?.trips).toHaveLength(1);
});

it('leaves out entries that this phone would refuse', async () => {
  const file = JSON.parse(await shared()) as CarFile;
  file.fillUps[0].litres = 500;
  file.trips[0].endedAt = Date.now() + HOUR;
  const app = await on(theirs);
  expect(app.receive(JSON.stringify(file))?.added).toBe(1);
  expect(app.receive(JSON.stringify({ ...file, uid: 'f'.repeat(32), car: { ...golf, tankLitres: 0 } }))).toBeNull();
  expect(app.cars()).toHaveLength(1);
});

it('refuses a file that is no car', async () => {
  const text = await shared();
  const { readCarFile } = await import('./carFile');
  const file = JSON.parse(text);
  for (const wrong of [
    '',
    'null',
    '[]',
    '{"formatVersion":2,"cars":[]}',
    JSON.stringify({ ...file, uid: "' OR 1=1" }),
    JSON.stringify({ ...file, trips: 'x' }),
    JSON.stringify({ ...file, trips: [{ ...file.trips[0], distanceKm: '10' }] }),
    JSON.stringify({ ...file, soundSystems: [{ uid: 'USB', name: 'USB' }] }),
  ])
    expect(readCarFile(wrong, now)).toBeNull();
  expect(readCarFile(JSON.stringify({ ...file, sharedCar: 2 }), now)).toBe('newer');
  expect(readCarFile(text, Date.now())).toEqual(file);
});

it('leaves no name of an entry behind when all data is deleted', async () => {
  await shared();
  const app = await on(mine);
  app.emptyTables();
  expect(phone.sqlite.prepare('SELECT * FROM removed_entry').all()).toEqual([]);
});

it('names the cars and entries of a phone that is updated, and shortens its pairings', async () => {
  let app = await on(mine);
  app.saveCar(golf);
  // As the version before left it.
  for (const { name } of mine.sqlite
    .prepare("SELECT name FROM sqlite_master WHERE type='trigger'")
    .all())
    mine.sqlite.exec(`DROP TRIGGER ${name}`);
  mine.sqlite.exec(
    'DROP TABLE removed_entry; DROP INDEX car_uid; ALTER TABLE car DROP COLUMN uid; ALTER TABLE trip DROP COLUMN guessed;',
  );
  for (const table of ['trip', 'fill_up', 'odometer_reading', 'level_reading'])
    mine.sqlite.exec(
      `DROP INDEX ${table}_uid; ALTER TABLE ${table} DROP COLUMN uid; ALTER TABLE ${table} DROP COLUMN changedAt;`,
    );
  mine.sqlite.exec(`
    INSERT INTO fill_up(time,litres,full,carId) VALUES (1,10,0,1),(2,20,0,1);
    INSERT INTO paired_route VALUES ('00:12:6f:15:41:33-tacl','VW BT',1),('USB','USB',1);
    PRAGMA user_version = 10;`);
  app = await on(mine);
  const file = app.carFile(1)!;
  expect(new Set([file.uid, ...file.fillUps.map((fillUp) => fillUp.uid)]).size).toBe(3);
  expect(file.soundSystems).toEqual([{ uid: ADDRESS, name: 'VW BT' }]);
  expect(app.bindings().map((b) => b.uid).sort()).toEqual([ADDRESS, 'USB']);
});
