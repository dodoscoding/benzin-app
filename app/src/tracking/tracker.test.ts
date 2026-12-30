/// <reference types="node" />
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { beforeEach, expect, it, vi } from 'vitest';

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
    withTransactionSync: (task: () => void) => task(),
  }),
}));

/** iOS's answers, as the library numbers them. */
const STATUS = { NotDetermined: 0, Restricted: 1, Denied: 2, Always: 3, WhenInUse: 4 };

const provider = (state: object = {}) => ({
  status: STATUS.Always as number,
  accuracyAuthorization: 0,
  enabled: true,
  ...state,
});

const library = {
  ready: vi.fn(async (_config: unknown) => ({ isMoving: false })),
  start: vi.fn(async () => {}),
  stop: vi.fn(async () => {}),
  getState: vi.fn(async (): Promise<{ enabled: boolean; isMoving?: boolean }> => ({ enabled: false })),
  changePace: vi.fn(async (_isMoving: boolean) => {}),
  getProviderState: vi.fn(async () => provider()),
  requestPermission: vi.fn(async (_permission: string) => STATUS.Always),
  onProviderChange: vi.fn((_listener: () => void) => {}),
  onLocation: vi.fn(),
  onMotionChange: vi.fn(),
  AuthorizationStatus: STATUS,
  AccuracyAuthorization: { Full: 0, Reduced: 1 },
  DesiredAccuracy: {},
  ActivityType: {},
  LogLevel: {},
};
vi.mock('react-native-background-geolocation', () => ({ default: library }));

const stored = new Map<string, string>();
vi.mock('expo-sqlite/kv-store', () => ({
  default: {
    getItemSync: (key: string) => stored.get(key) ?? null,
    setItemSync: (key: string, value: string) => void stored.set(key, value),
    removeItemSync: (key: string) => void stored.delete(key),
  },
}));

const car = { name: 'C 200', bodyType: 'sedan', tankLitres: 50, averageConsumption: 7.2 } as const;
const recorder = {
  resume: vi.fn(),
  point: vi.fn(),
  motion: vi.fn(),
  reset: vi.fn(),
  close: vi.fn(),
};

/** Loads the app as a launch does, on the database as it is. */
async function launch() {
  vi.resetModules();
  const { saveCar } = await import('../db/history');
  const tracker = await import('./tracker');
  return { ...tracker, saveCar, prepare: () => tracker.prepareTracking(recorder as never) };
}

beforeEach(() => {
  sqlite = new DatabaseSync(':memory:');
  stored.clear();
  vi.resetAllMocks();
  library.ready.mockImplementation(async () => ({ isMoving: false }));
  library.start.mockImplementation(async () => {});
  library.getState.mockImplementation(async () => ({ enabled: false }));
  library.getProviderState.mockImplementation(async () => provider());
  library.requestPermission.mockImplementation(async () => STATUS.Always);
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
    library.getProviderState.mockResolvedValue(provider({ status: STATUS[status] }));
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
    await app.prepare();
    library.getProviderState.mockResolvedValueOnce({ ...provider(), status: STATUS[status] });
    expect(await app.needsLocationIntro()).toBe(explains);
  },
);

it.each([
  ['on', { enabled: true, isMoving: false }, 1],
  ['off', { enabled: false, isMoving: false }, 0],
  ['recording already', { enabled: true, isMoving: true }, 0],
])('records at once when asked with tracking %s', async (_, state, times) => {
  const app = await launch();
  library.getState.mockImplementation(async () => state);
  void app.prepare();
  await app.recordNow();
  expect(library.changePace).toHaveBeenCalledTimes(times);
});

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

it('does not know the location problem before iOS has answered', async () => {
  const app = await launch();
  expect(app.currentLocationProblem()).toBeUndefined();
});

it('announces the location problem, and that it is gone', async () => {
  const app = await launch();
  await app.prepare();
  const listener = vi.fn();
  app.onLocationProblemChanged(listener);
  library.getProviderState.mockResolvedValueOnce(provider({ accuracyAuthorization: 1 }));
  await app.refreshLocationProblem();
  expect(app.currentLocationProblem()).toBe('reducedAccuracy');
  await app.refreshLocationProblem();
  expect(app.currentLocationProblem()).toBeNull();
  expect(listener).toHaveBeenCalledTimes(2);
});

it('reads again when the library reports a change', async () => {
  const app = await launch();
  await app.prepare();
  library.getProviderState.mockResolvedValue(provider({ status: STATUS.Denied }));
  library.onProviderChange.mock.calls[0][0]();
  await vi.waitFor(() => expect(app.currentLocationProblem()).toBe('refused'));
});

it('reads once tracking has started, and then sees that motion access is off', async () => {
  const app = await launch();
  app.saveCar(car);
  let enabled = false;
  library.getState.mockImplementation(async () => ({ enabled }));
  library.start.mockImplementation(async () => {
    enabled = true;
  });
  library.requestPermission.mockRejectedValue(5);
  void app.prepare();
  await app.startTrackingIfAllowed();
  await vi.waitFor(() => expect(app.currentLocationProblem()).toBe('motionOff'));
});

it.each(['NotDetermined', 'Restricted', 'Denied', 'WhenInUse', 'Always'] as const)(
  'does not ask for motion access while tracking is off (%s)',
  async (status) => {
    const app = await launch();
    library.getProviderState.mockResolvedValue(provider({ status: STATUS[status] }));
    await app.refreshLocationProblem();
    expect(library.requestPermission).not.toHaveBeenCalled();
  },
);

it.each(['NotDetermined', 'Restricted', 'Denied', 'WhenInUse'] as const)(
  'does not ask for motion access with %s, also while tracking is on',
  async (status) => {
    const app = await launch();
    library.getState.mockResolvedValue({ enabled: true });
    library.getProviderState.mockResolvedValue(provider({ status: STATUS[status] }));
    await app.refreshLocationProblem();
    expect(library.requestPermission).not.toHaveBeenCalled();
  },
);

it('takes only "refused" for motion access being off', async () => {
  const app = await launch();
  library.getState.mockResolvedValue({ enabled: true });
  library.requestPermission.mockRejectedValue(1);
  await app.refreshLocationProblem();
  expect(app.currentLocationProblem()).toBeNull();
});

it('does not let an old answer overwrite a newer one', async () => {
  const app = await launch();
  let answerOld = () => {};
  library.getProviderState.mockReturnValueOnce(
    new Promise((resolve) => (answerOld = () => resolve(provider({ status: STATUS.Denied })))),
  );
  const old = app.refreshLocationProblem();
  await new Promise((resolve) => setTimeout(resolve));
  await app.refreshLocationProblem();
  answerOld();
  await old;
  expect(app.currentLocationProblem()).toBeNull();
});

it('keeps what was known when a read fails', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const app = await launch();
  library.getProviderState.mockRejectedValueOnce(new Error('no answer'));
  await app.refreshLocationProblem();
  expect(app.currentLocationProblem()).toBeUndefined();
  library.getProviderState.mockResolvedValueOnce(provider({ status: STATUS.Denied }));
  await app.refreshLocationProblem();
  library.getProviderState.mockRejectedValueOnce(new Error('no answer'));
  await app.refreshLocationProblem();
  expect(app.currentLocationProblem()).toBe('refused');
});

it.each([
  ['on', {}],
  ['limited', { accuracyAuthorization: 1 }],
  ['limited', { status: STATUS.WhenInUse }],
] as const)('says tracking is %s', async (status, state) => {
  const app = await launch();
  library.getState.mockResolvedValue({ enabled: true });
  library.getProviderState.mockResolvedValue(provider(state));
  expect(await app.trackingStatus()).toBe(status);
});

it.each(['launch', 'Devam'] as const)(
  'switches the library off before %s while iOS has no answer, or it would ask by itself',
  async (when) => {
    const app = await launch();
    const next = when === 'launch' ? library.ready : library.start;
    if (when === 'Devam') await app.prepare();
    library.getProviderState.mockResolvedValueOnce({ ...provider(), status: STATUS.NotDetermined });
    await (when === 'launch' ? app.prepare() : app.startTracking());
    expect(library.stop).toHaveBeenCalledOnce();
    expect(library.stop.mock.invocationCallOrder[0]).toBeLessThan(next.mock.invocationCallOrder[0]);
  },
);

it('leaves the library on when iOS has an answer', async () => {
  const app = await launch();
  await app.prepare();
  await app.startTracking();
  expect(library.stop).not.toHaveBeenCalled();
});

it('tells every listener, also after one that throws', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const app = await launch();
  await app.prepare();
  const second = vi.fn();
  app.onLocationProblemChanged(() => {
    throw new Error('broken');
  });
  app.onLocationProblemChanged(second);
  await app.refreshLocationProblem();
  expect(second).toHaveBeenCalledOnce();
  expect(log).toHaveBeenCalledWith('Location listener failed', expect.any(Error));
  log.mockRestore();
});

it('attaches the listeners although the last trip cannot be closed', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const app = await launch();
  recorder.resume.mockImplementationOnce(() => {
    throw new Error('disk full');
  });
  await app.prepare();
  expect(library.onLocation).toHaveBeenCalledOnce();
  expect(library.onMotionChange).toHaveBeenCalledOnce();
  expect(library.onProviderChange).toHaveBeenCalledOnce();
});

it('tries a failed setup again on the next return to the front', async () => {
  const app = await launch();
  app.saveCar(car);
  library.ready.mockRejectedValueOnce(new Error('once'));
  await expect(app.prepare()).rejects.toThrow('once');
  await app.startTrackingIfAllowed();
  await app.startTrackingIfAllowed();
  expect(library.ready).toHaveBeenCalledTimes(2);
  expect(library.onLocation).toHaveBeenCalledOnce();
  expect(library.onMotionChange).toHaveBeenCalledOnce();
});

it('does not say tracking is on while the setup keeps failing, as nothing is recorded then', async () => {
  const app = await launch();
  library.getState.mockResolvedValue({ enabled: true });
  library.ready.mockRejectedValue(new Error('broken'));
  await app.prepare().catch(() => {});
  await expect(app.trackingStatus()).rejects.toThrow('broken');
  library.ready.mockResolvedValue({ isMoving: false });
  expect(await app.trackingStatus()).toBe('on');
  expect(library.onLocation).toHaveBeenCalledOnce();
});

it('names the location problem although the setup fails', async () => {
  const app = await launch();
  library.ready.mockRejectedValue(new Error('broken'));
  await app.prepare().catch(() => {});
  library.getProviderState.mockResolvedValue(provider({ status: STATUS.Denied }));
  await app.refreshLocationProblem();
  expect(app.currentLocationProblem()).toBe('refused');
});

it.each([
  ['refused', { status: STATUS.Denied }],
  ['never asked', { status: STATUS.NotDetermined }],
  ['services off', { enabled: false }],
])('says tracking is off when access is %s', async (_name, state) => {
  const app = await launch();
  library.getState.mockResolvedValue({ enabled: true });
  library.getProviderState.mockResolvedValue(provider(state));
  expect(await app.trackingStatus()).toBe('off');
});

it('checks the vehicle before recording motion and real GPS points without a screen', async () => {
  const app = await launch();
  const check = vi.fn();
  app.onTrackingWake(check);
  await app.prepare();
  const location = {
    uuid: 'here',
    timestamp: new Date().toISOString(),
    coords: { latitude: 41, longitude: 29, accuracy: 3, speed: 11 },
  };
  library.onMotionChange.mock.calls[0][0]({ isMoving: true, location });
  library.onLocation.mock.calls[0][0]({ ...location, sample: true });
  library.onLocation.mock.calls[0][0](location);
  expect(check).toHaveBeenCalledTimes(3);
  expect(check.mock.invocationCallOrder[1]).toBeLessThan(
    recorder.motion.mock.invocationCallOrder[0],
  );
  expect(check.mock.invocationCallOrder[2]).toBeLessThan(
    recorder.point.mock.invocationCallOrder[0],
  );
});

it('stays off after the driver paused it, also at the next launch, until it is started again', async () => {
  const app = await launch();
  app.saveCar(car);
  void app.prepare();
  await app.pauseTracking();
  expect(library.stop).toHaveBeenCalled();
  await app.startTrackingIfAllowed();
  const next = await launch();
  void next.prepare();
  await next.startTrackingIfAllowed();
  expect(library.start).not.toHaveBeenCalled();
  await next.startTracking();
  await next.startTrackingIfAllowed();
  expect(library.start).toHaveBeenCalled();
  expect(stored.has('trackingPaused')).toBe(false);
});

it('reads the position for the weather only when iOS allows it, and stores none', async () => {
  const getCurrentPosition = vi.fn(async () => ({ coords: { latitude: 35.1, longitude: 33.9 } }));
  Object.assign(library, { getCurrentPosition });
  const { currentPlace } = await import('./tracker');
  for (const status of ['NotDetermined', 'Denied'] as const) {
    library.getProviderState.mockResolvedValueOnce(provider({ status: STATUS[status] }));
    expect(await currentPlace()).toBeNull();
  }
  expect(getCurrentPosition).not.toHaveBeenCalled();
  library.getProviderState.mockResolvedValueOnce(provider({ status: STATUS.WhenInUse }));
  expect(await currentPlace()).toEqual({ latitude: 35.1, longitude: 33.9 });
  expect(getCurrentPosition).toHaveBeenCalledWith(expect.objectContaining({ persist: false }));
  // Naming a place needs the spot itself, and not one from minutes ago.
  const { exactPlace } = await import('./tracker');
  library.getProviderState.mockResolvedValueOnce(provider({ status: STATUS.WhenInUse }));
  await exactPlace();
  expect(getCurrentPosition).toHaveBeenLastCalledWith(
    expect.objectContaining({ persist: false, desiredAccuracy: 10, maximumAge: 10_000 }),
  );
});
