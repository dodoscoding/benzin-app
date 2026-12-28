/// <reference types="node" />
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { beforeEach, expect, it, vi } from 'vitest';

// A drive as the location library reports it, through the app's real recorder and storage, to the fuel.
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
    withTransactionSync: (task: () => void) => task(),
  }),
}));
vi.mock('expo-sqlite/kv-store', () => ({
  default: { getItemSync: () => null, setItemSync() {}, removeItemSync() {} },
}));

type Listener = (event: never) => void;
/** Like the library, it drops an event that nobody listens to yet. */
const library = {
  listeners: new Map<string, Listener>(),
  emit: (name: string, event: unknown) => library.listeners.get(name)?.(event as never),
  ready: vi.fn(),
  getProviderState: async () => ({ status: 3, accuracyAuthorization: 0, enabled: true }),
  onLocation: (listener: Listener) => library.listeners.set('location', listener),
  onMotionChange: (listener: Listener) => library.listeners.set('motionchange', listener),
  onProviderChange: () => {},
  AuthorizationStatus: { NotDetermined: 0, Always: 3, WhenInUse: 4 },
  DesiredAccuracy: {},
  ActivityType: {},
  LogLevel: {},
};
vi.mock('react-native-background-geolocation', () => ({ default: library }));

const car = { name: 'C 200', bodyType: 'sedan', tankLitres: 50, averageConsumption: 7 } as const;
const HOUR = 3_600_000;
const START = Date.UTC(2026, 11, 28, 10);

/** One position every 10 seconds at 90 km/h. */
const location = (i: number, isMoving = true) => ({
  uuid: `p${i}`,
  timestamp: new Date(START + i * 10_000).toISOString(),
  is_moving: isMoving,
  coords: { latitude: 35 + (i * 0.25) / 111.195, longitude: 33, accuracy: 8, speed: 25 },
});

async function launch() {
  const history = await import('../db/history');
  const { TripRecorder } = await import('./recorder');
  const { tripStore } = await import('./store');
  const tracker = await import('./tracker');
  const { fuelState } = await import('../fuel/fuelState');
  return {
    ...history,
    prepare: () => tracker.prepareTracking(new TripRecorder(tripStore, () => {})),
    level: () => fuelState(history.readHistory()!).estimate.fuel!.litres / car.tankLitres,
  };
}

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers({ now: START - HOUR, toFake: ['Date'] });
  sqlite = new DatabaseSync(':memory:');
  library.listeners.clear();
  library.ready.mockReset().mockResolvedValue({ isMoving: false });
});

function drive(from: number, to: number) {
  for (let i = from; i <= to; i++) {
    vi.setSystemTime(START + i * 10_000);
    library.emit('location', location(i));
  }
}

it('lowers the fuel after a two-hour drive', async () => {
  const app = await launch();
  app.saveCarAndLevel(car, 0.5);
  await app.prepare();
  library.emit('motionchange', { isMoving: true, location: location(0) });
  drive(1, 720);
  library.emit('motionchange', { isMoving: false, location: location(720, false) });
  expect(app.readHistory()?.trips[0].distanceKm).toBeCloseTo(180, 0);
  expect(app.level()).toBeLessThan(0.35);
});

it('lowers the fuel also when the start of the drive was reported before the app listened', async () => {
  const app = await launch();
  app.saveCarAndLevel(car, 0.5);
  // iOS wakes the app for the drive: the library reports the start while it gets ready.
  library.ready.mockImplementation(async () => {
    library.emit('motionchange', { isMoving: true, location: location(0) });
    return { isMoving: false };
  });
  await app.prepare();
  drive(1, 720);
  library.emit('motionchange', { isMoving: false, location: location(720, false) });
  expect(app.level()).toBeLessThan(0.35);
});
