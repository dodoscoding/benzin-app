/// <reference types="node" />
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { beforeEach, expect, it, vi } from 'vitest';

// The real storage code on Node's SQLite, through the few calls of expo-sqlite that it uses.
let sqlite: DatabaseSync;
vi.mock('expo-sqlite', () => ({
  openDatabaseSync: () => ({
    execSync: (sql: string) => sqlite.exec(sql),
    getAllSync: (sql: string) => sqlite.prepare(sql).all(),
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
vi.mock('expo-sqlite/kv-store', () => ({
  default: { getItemSync: () => null, setItemSync() {}, removeItemSync() {} },
}));

const publish = vi.fn<(json: string) => void>();
vi.mock('react-native', () => ({
  NativeModules: {
    FuelBridge: { publish, activate() {}, connected() {}, routes() {}, emptyGarage() {} },
  },
  NativeEventEmitter: class {
    addListener = () => ({ remove() {} });
  },
  AppState: { currentState: 'background', addEventListener: () => ({ remove() {} }) },
}));
vi.mock('./garage/GarageScreen', () => ({ savedFinish: () => undefined }));
vi.mock('./stations/notifications', () => ({ stationNotifier: { schedule() {}, cancel() {} } }));
vi.mock('./tracking/tracker', () => ({
  currentLocationProblem: () => null,
  onLocationProblemChanged() {},
  onTrackingWake() {},
  prepareTracking() {},
}));

const NOW = new Date(2026, 11, 24, 12, 0).getTime();
const MINUTE = 60_000;
const CAR = { name: 'C 200', bodyType: 'sedan', tankLitres: 50, averageConsumption: 7 } as const;

/** What was sent since the last call, and whether the widgets were redrawn for it. */
function sent() {
  const all = publish.mock.calls.map(([json]) => JSON.parse(json) as Record<string, string>);
  publish.mockClear();
  return { all, redrawn: all.filter(({ quiet }) => !quiet) };
}

async function launch() {
  vi.resetModules();
  const history = await import('./db/history');
  const { tripStore } = await import('./tracking/store');
  const { prepareDriveTest } = await import('./driveTest');
  history.saveCarAndLevel(CAR, 0.8);
  await prepareDriveTest();
  sent();
  /** One point every 5 seconds at 72 km/h, from one minute to another. */
  const drive = (from: number, to: number) => {
    for (let s = from * 60; s <= to * 60; s += 5) {
      vi.setSystemTime(NOW + s * 1000);
      tripStore.addPoint({
        id: String(s),
        time: Date.now(),
        latitude: 41 + (s * 20) / 111_195,
        longitude: 29,
        accuracy: 5,
        speed: 20,
      });
    }
  };
  return { ...history, tripStore, drive };
}

beforeEach(() => {
  sqlite = new DatabaseSync(':memory:');
  vi.useFakeTimers({ now: NOW, toFake: ['Date', 'setInterval'] });
  publish.mockClear();
});

it('redraws the widgets every 10 minutes during a trip, and the drive card every minute', async () => {
  const app = await launch();
  app.drive(1, 60);
  const { all, redrawn } = sent();
  expect(all.length).toBeGreaterThan(50);
  expect(redrawn.length).toBeGreaterThanOrEqual(5);
  expect(redrawn.length).toBeLessThanOrEqual(6);
  expect(all.at(-1)!.last).toMatch(/^Sürüş 7\d/);
});

it('redraws them at once for an entry and at the end of the trip', async () => {
  const app = await launch();
  app.drive(1, 3);
  expect(sent().redrawn).toEqual([]);
  app.levelReadings.add({ time: Date.now(), level: 0.5 });
  expect(sent().redrawn).toMatchObject([{ percent: '%50' }]);
  app.drive(4, 5);
  expect(sent().redrawn).toEqual([]);
  app.tripStore.closeOpenPoints({
    startedAt: NOW + MINUTE,
    endedAt: Date.now(),
    distanceKm: 5,
    averageMovingKmh: 72,
  });
  expect(sent().redrawn).toMatchObject([{ last: expect.stringMatching(/^Son sürüş/) }]);
});
