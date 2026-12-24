/// <reference types="node" />
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { beforeEach, expect, it, vi } from 'vitest';

// The real storage code on Node's SQLite, through the few calls of expo-sqlite that it uses.
let sqlite: DatabaseSync;
vi.mock('expo-sqlite', () => ({
  openDatabaseSync: () => ({
    execSync: (sql: string) => sqlite.exec(sql),
    getAllSync: (sql: string) => sqlite.prepare(sql).all(),
    getFirstSync: (sql: string) => sqlite.prepare(sql).get() ?? null,
    runSync(sql: string, params: SQLInputValue[] = []) {
      const { changes, lastInsertRowid } = sqlite.prepare(sql).run(...params);
      return { changes, lastInsertRowId: lastInsertRowid };
    },
    withTransactionSync: (task: () => void) => task(),
  }),
}));

/** iOS's answers, as the library numbers them. */
const STATUS = { NotDetermined: 0, Restricted: 1, Denied: 2, Always: 3, WhenInUse: 4 };

const library = {
  ready: vi.fn(async (_config: unknown) => ({ isMoving: false })),
  start: vi.fn(async () => {}),
  getState: vi.fn(async () => ({ enabled: false })),
  getProviderState: vi.fn(async () => ({ status: STATUS.Always })),
  onLocation: vi.fn(),
  onMotionChange: vi.fn(),
  AuthorizationStatus: STATUS,
  DesiredAccuracy: {},
  ActivityType: {},
  LogLevel: {},
};
vi.mock('react-native-background-geolocation', () => ({ default: library }));

const car = { name: 'C 200', bodyType: 'sedan', tankLitres: 50, averageConsumption: 7.2 } as const;
const recorder = { resume: vi.fn(), point: vi.fn(), motion: vi.fn() };

/** Loads the app as a launch does, on the database as it is. */
async function launch() {
  vi.resetModules();
  const { saveCar } = await import('../db/history');
  const tracker = await import('./tracker');
  return { ...tracker, saveCar, prepare: () => tracker.prepareTracking(recorder as never) };
}

beforeEach(() => {
  sqlite = new DatabaseSync(':memory:');
  vi.clearAllMocks();
});

it('starts by itself with a saved car and "Always"', async () => {
  const app = await launch();
  app.saveCar(car);
  void app.prepare();
  await app.startTrackingIfAllowed();
  expect(library.start).toHaveBeenCalledOnce();
});

it('waits until the library is ready', async () => {
  const app = await launch();
  app.saveCar(car);
  let finishReady = () => {};
  library.ready.mockReturnValueOnce(
    new Promise((resolve) => (finishReady = () => resolve({ isMoving: false }))),
  );
  void app.prepare();
  const started = app.startTrackingIfAllowed();
  await new Promise((resolve) => setTimeout(resolve));
  expect(library.start).not.toHaveBeenCalled();
  finishReady();
  await started;
  expect(library.start).toHaveBeenCalledOnce();
});

it('stays off without a car, so that nothing is asked before the driver knows why', async () => {
  const app = await launch();
  void app.prepare();
  await app.startTrackingIfAllowed();
  expect(library.start).not.toHaveBeenCalled();
});

it.each(['NotDetermined', 'Restricted', 'Denied', 'WhenInUse'] as const)(
  'stays off while access is %s, because starting could open an iOS window',
  async (status) => {
    const app = await launch();
    app.saveCar(car);
    library.getProviderState.mockResolvedValueOnce({ status: STATUS[status] });
    void app.prepare();
    await app.startTrackingIfAllowed();
    expect(library.start).not.toHaveBeenCalled();
  },
);

it.each([
  ['NotDetermined', true],
  ['Denied', true],
  ['WhenInUse', true],
  ['Always', false],
] as const)(
  'explains location after the first car while access is %s: %s',
  async (status, explains) => {
    const app = await launch();
    library.getProviderState.mockResolvedValueOnce({ status: STATUS[status] });
    void app.prepare();
    expect(await app.needsLocationIntro()).toBe(explains);
  },
);

it('leaves tracking alone when it is on already', async () => {
  const app = await launch();
  app.saveCar(car);
  library.getState.mockResolvedValueOnce({ enabled: true });
  void app.prepare();
  await app.startTrackingIfAllowed();
  expect(library.start).not.toHaveBeenCalled();
});

it("switches the library's own alert about location settings off", async () => {
  const app = await launch();
  await app.prepare();
  expect(library.ready).toHaveBeenCalledWith(
    expect.objectContaining({
      geolocation: expect.objectContaining({ disableLocationAuthorizationAlert: true }),
    }),
  );
});
