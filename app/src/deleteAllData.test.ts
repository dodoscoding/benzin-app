/// <reference types="node" />
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

// The real storage code on Node's SQLite, through the few calls of expo-sqlite that it uses. The
// database is a real file, so that its bytes can be searched.
let sqlite: DatabaseSync;
let folder: string;
/** Set to make one statement fail. */
let failing: RegExp | undefined;
const check = (sql: string) => {
  if (failing?.test(sql)) throw new Error('disk I/O error');
};
vi.mock('./sharedCar/config', () => ({ sharingConfig: () => null }));
vi.mock('expo-crypto', () => ({}));
vi.mock('expo-haptics', () => ({}));
vi.mock('expo-secure-store', () => ({ getItemAsync: async () => null, deleteItemAsync: async () => {} }));
vi.mock('expo-sqlite', () => ({
  openDatabaseSync: () => ({
    execSync(sql: string) {
      check(sql);
      sqlite.exec(sql);
    },
    getAllSync: (sql: string, params: SQLInputValue[] = []) => sqlite.prepare(sql).all(...params),
    getFirstSync(sql: string, params: SQLInputValue[] = []) {
      check(sql);
      return sqlite.prepare(sql).get(...params) ?? null;
    },
    runSync(sql: string, params: SQLInputValue[] = []) {
      check(sql);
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

const STATUS = { NotDetermined: 0, Restricted: 1, Denied: 2, Always: 3, WhenInUse: 4 };
/** What the library has been asked to do, in order. */
let calls: string[];
let tracking = false;
let access: number;
type Listener = (event: never) => void;
let onLocation: Listener;
let onMotion: Listener;
const library = {
  ready: vi.fn(async () => ({ isMoving: false })),
  start: vi.fn(async () => {
    calls.push('start');
    tracking = true;
  }),
  stop: vi.fn(async () => {
    calls.push('stop');
    tracking = false;
  }),
  getState: vi.fn(async () => ({ enabled: tracking })),
  getProviderState: vi.fn(async () => ({
    status: access,
    accuracyAuthorization: 0,
    enabled: true,
  })),
  requestPermission: vi.fn(async () => STATUS.Always),
  destroyLocations: vi.fn(async () => void calls.push('destroyLocations')),
  logger: { destroyLog: vi.fn(async () => void calls.push('destroyLog')) },
  onProviderChange: vi.fn(),
  onLocation: (listener: Listener) => (onLocation = listener),
  onMotionChange: (listener: Listener) => (onMotion = listener),
  AuthorizationStatus: STATUS,
  AccuracyAuthorization: { Full: 0, Reduced: 1 },
  DesiredAccuracy: {},
  ActivityType: {},
  LogLevel: {},
};
vi.mock('react-native-background-geolocation', () => ({ default: library }));

const notifications = {
  cancelAllScheduledNotificationsAsync: vi.fn(async () => {}),
  dismissAllNotificationsAsync: vi.fn(async () => {}),
  cancelScheduledNotificationAsync: vi.fn(async () => {}),
  dismissNotificationAsync: vi.fn(async () => {}),
  getPermissionsAsync: vi.fn(async () => ({ granted: false })),
};
vi.mock('expo-notifications', () => notifications);

/** Our native module that removes what the library's deletions leave behind. */
const removeTraces = vi.fn(async () => void calls.push('removeTraces'));
vi.mock('../modules/location-traces', () => ({ removeLocationTraces: removeTraces }));

const updateTimeline = vi.fn<(entries: { props: object }[]) => void>();
const forgetAccounts = vi.fn(async () => {});
vi.mock('./carLink/accounts', () => ({ forgetAccounts }));
vi.mock('react-native', () => ({
  NativeModules: {},
  AppState: { currentState: 'background', addEventListener: () => ({ remove: () => {} }) },
}));
vi.mock('./garage/GarageScreen', () => ({ savedFinish: () => undefined }));

vi.mock('./widget/FuelWidget', () => ({ default: { updateTimeline } }));
/** The store that keeps the widget's location warning. It is not the app's database. */
const stored = new Map<string, string>();
vi.mock('expo-sqlite/kv-store', () => ({
  default: {
    getItemSync: (key: string) => stored.get(key) ?? null,
    setItemSync: (key: string, value: string) => void stored.set(key, value),
    removeItemSync: (key: string) => void stored.delete(key),
    getAllKeysSync: () => [...stored.keys()],
  },
}));
const deleteCarImages = vi.fn();
const copyCarImages = vi.fn(async () => ({ low: 'sedan.png' }));
vi.mock('./widget/pictures', () => ({ copyCarImages, deleteCarImages }));
const deleteExportFiles = vi.fn();
vi.mock('./export/exportFile', () => ({ deleteExportFiles }));

const NOW = new Date(2026, 11, 24, 12, 0).getTime();
const CAR = { name: 'C 200', bodyType: 'sedan', tankLitres: 50, averageConsumption: 7 } as const;
const NO_CAR = { label: 'Aracını eklemek için aç' };
/** What the widget was sent last: every entry of its timeline. */
const widget = () => updateTimeline.mock.lastCall?.[0].map(({ props }) => props);

/** A made-up point on a made-up road. */
const point = (i: number) => ({
  id: `point-${i}`,
  time: NOW - 1_000_000 + i * 10_000,
  latitude: 41.0123456 + (i * 0.2) / 111.195,
  longitude: 29.0654321,
  accuracy: 5,
  speed: 20,
});

/** The same point as the library hands it over. */
const location = (i: number) => {
  const { id, time, latitude, longitude, accuracy, speed } = point(i);
  return {
    uuid: id,
    timestamp: new Date(time).toISOString(),
    coords: { latitude, longitude, accuracy, speed },
  };
};

/** Loads the app as a launch does, on the database as it is. */
async function launch() {
  vi.resetModules();
  const history = await import('./db/history');
  const { tripStore, listTrips } = await import('./tracking/store');
  const tracker = await import('./tracking/tracker');
  const driveTest = await import('./driveTest');
  const { startWidgetUpdates } = await import('./widget/updateWidget');
  const { deleteAllData, finishDeletion } = await import('./deleteAllData');
  await startWidgetUpdates();
  await driveTest.prepareDriveTest();
  return {
    ...history,
    ...tracker,
    tripStore,
    listTrips,
    deleteAllData,
    finishDeletion,
    questions: driveTest.stationQuestions,
  };
}
type App = Awaited<ReturnType<typeof launch>>;

const rows = () =>
  Object.fromEntries(
    sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite%'")
      .all()
      .map(({ name }) => [
        String(name),
        Number(sqlite.prepare(`SELECT COUNT(*) AS n FROM "${name}"`).get()!.n),
      ]),
  );

const isEmpty = () => Object.values(rows()).every((n) => n === 0);

/** Something in every table: a full history, a trip in progress and an open station question. */
async function launchWithHistory() {
  const app = await launch();
  app.saveCar(CAR);
  app.fillUps.add({ time: NOW - 50_000_000, litres: 30, full: true });
  app.odometerReadings.add({ time: NOW - 40_000_000, km: 1000 });
  app.levelReadings.add({ time: NOW - 30_000_000, level: 0.5 });
  app.levelReadings.add({ time: NOW - 30_000_001, level: 0.4 });
  app.levelReadings.remove(2); // leaves its name behind, for a second phone
  [0, 1, 2, 3].forEach((i) => app.tripStore.addPoint(point(i)));
  app.tripStore.closeOpenPoints({
    startedAt: point(0).time,
    endedAt: point(3).time,
    distanceKm: 100,
    averageMovingKmh: 100,
  });
  [4, 5, 6].forEach((i) => app.tripStore.addPoint(point(i))); // a trip in progress
  sqlite.exec(`
    INSERT INTO station_question (stoppedAt, dueAt, latitude, longitude)
      VALUES (${NOW - 600_000}, ${NOW - 300_000}, 41.0123456, 29.0654321);
    INSERT INTO latest_stop (id, stoppedAt, latitude, longitude)
      VALUES (1, ${NOW - 600_000}, 41.0123456, 29.0654321);
    INSERT INTO paired_route (uid,name,carId) VALUES ('test-route','Test Car',1);
    INSERT INTO notification_offer (id) VALUES (1);
    INSERT INTO due_date (carId, kind, day, daysBefore) VALUES (1, 'sigorta', '2027-03-01', 15);
    INSERT INTO place (kind, latitude, longitude) VALUES ('home', 35.1, 33.3);
  `);
  app.questions.forget(); // written past them
  calls = [];
  await app.startTrackingIfAllowed();
  return app;
}

/** Whether a coordinate of any made-up point is anywhere in the database's files. */
function coordinatesOnDisk(): boolean {
  const bytes = (value: number) => {
    const buffer = Buffer.alloc(8);
    buffer.writeDoubleBE(value);
    return buffer;
  };
  const wanted = [0, 1, 2, 3, 4, 5, 6].flatMap((i) => [
    bytes(point(i).latitude),
    bytes(point(i).longitude),
  ]);
  return ['', '-wal', '-shm', '-journal'].some((suffix) => {
    const path = join(folder, 'app.db' + suffix);
    if (!existsSync(path)) return false;
    const content = readFileSync(path);
    return wanted.some((coordinate) => content.includes(coordinate));
  });
}

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'delete-'));
  sqlite = new DatabaseSync(join(folder, 'app.db'));
  failing = undefined;
  calls = [];
  tracking = false;
  access = STATUS.Always;
  stored.clear();
  vi.clearAllMocks();
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
});

afterEach(() => {
  sqlite.close();
  rmSync(folder, { recursive: true });
});

it('empties every table and removes every copy', async () => {
  const app = await launchWithHistory();
  expect(Object.values(rows()).every((n) => n > 0)).toBe(true);
  expect(app.questions.read()).toHaveLength(1);
  expect(coordinatesOnDisk()).toBe(true);
  calls = [];

  expect(await app.deleteAllData()).toBe('deleted');

  expect(isEmpty()).toBe(true);
  expect(coordinatesOnDisk()).toBe(false);
  expect(app.readHistory()).toBeNull();
  expect(app.listTrips()).toEqual([]);
  expect(app.questions.read()).toEqual([]);
  expect(calls).toEqual(['stop', 'destroyLocations', 'destroyLog', 'removeTraces']);
  expect(notifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalled();
  expect(notifications.dismissAllNotificationsAsync).toHaveBeenCalled();
  expect(deleteExportFiles).toHaveBeenCalled();
  expect(widget()).toEqual([NO_CAR]);
  expect(deleteCarImages).toHaveBeenCalled();
});

const KEPT = [
  'garage.v1.selection',
  'garage.v1.selection.2',
  'garage.v1.color.golf',
  'garage.v1.base.golf',
  'trackingPaused',
];

it('removes every car picture and colour, and the choice to pause tracking', async () => {
  const app = await launchWithHistory();
  KEPT.forEach((key) => stored.set(key, 'x'));
  expect(await app.deleteAllData()).toBe('deleted');
  expect(stored.size).toBe(0);
});

it('keeps them while the car could not be deleted', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const app = await launchWithHistory();
  KEPT.forEach((key) => stored.set(key, 'x'));
  failing = /DELETE FROM "trip"/;
  expect(await app.deleteAllData()).toBe('incomplete');
  expect([...stored.keys()]).toEqual(expect.arrayContaining(KEPT));
});

it('forgets the answer about the weather, also when the car could not be deleted', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const app = await launchWithHistory();
  stored.set('weatherAnswer', 'yes');
  failing = /DELETE FROM "trip"/;
  expect(await app.deleteAllData()).toBe('incomplete');
  expect(stored.has('weatherAnswer')).toBe(false);
});

it('also empties a table that a later version adds', async () => {
  const app = await launchWithHistory();
  sqlite.exec('CREATE TABLE later (id INTEGER PRIMARY KEY); INSERT INTO later VALUES (1)');
  await app.deleteAllData();
  expect(rows().later).toBe(0);
});

it('does not reuse the number of a deleted station question', async () => {
  const app = await launchWithHistory();
  const [{ id }] = app.questions.read();
  await app.deleteAllData();
  const next = sqlite
    .prepare(
      'INSERT INTO station_question (stoppedAt, dueAt, latitude, longitude) VALUES (1, 1, 1, 1)',
    )
    .run().lastInsertRowid;
  expect(Number(next)).toBeGreaterThan(id);
});

it('writes nothing for a point that is on the way', async () => {
  const app = await launchWithHistory();
  library.stop.mockImplementationOnce(async () => {
    tracking = false;
    // What the library still hands over while it stops, and while the rest is deleted.
    onMotion({ isMoving: true, location: location(7) } as never);
    onLocation(location(8) as never);
  });
  library.destroyLocations.mockImplementationOnce(async () => {
    onLocation(location(9) as never);
    onMotion({ isMoving: false, location: location(9) } as never);
  });
  expect(await app.deleteAllData()).toBe('deleted');
  onLocation(location(10) as never);
  onMotion({ isMoving: true, location: location(11) } as never);
  expect(isEmpty()).toBe(true);
});

it('records again once tracking starts for a new car', async () => {
  const app = await launchWithHistory();
  onMotion({ isMoving: true, location: location(7) } as never);
  await app.deleteAllData();
  calls = [];
  await app.startTrackingIfAllowed();
  expect(calls).toEqual([]); // no car

  app.saveCar(CAR);
  await app.startTrackingIfAllowed();
  expect(calls).toEqual(['start']);
  onLocation(location(20) as never); // the recorder forgot that the car was moving
  expect(rows().trip_point).toBe(0);
  onMotion({ isMoving: true, location: location(21) } as never);
  expect(rows().trip_point).toBe(1);
});

it('does not start tracking in the middle of deleting', async () => {
  const app = await launchWithHistory();
  calls = [];
  let finish = () => {};
  library.stop.mockImplementationOnce(async () => {
    calls.push('stop');
    await new Promise<void>((resolve) => (finish = resolve));
    tracking = false;
  });
  const deleted = app.deleteAllData();
  const started = app.startTrackingIfAllowed(); // the app comes to the front
  await new Promise((resolve) => setTimeout(resolve));
  finish();
  await Promise.all([deleted, started]);
  expect(calls).toEqual(['stop', 'destroyLocations', 'destroyLog', 'removeTraces']);
  expect(tracking).toBe(false);
});

it('stops tracking that was just about to start', async () => {
  const app = await launchWithHistory();
  tracking = false;
  calls = [];
  const started = app.startTrackingIfAllowed();
  const deleted = app.deleteAllData();
  await Promise.all([started, deleted]);
  expect(calls).toEqual(['start', 'stop', 'destroyLocations', 'destroyLog', 'removeTraces']);
  expect(tracking).toBe(false);
});

it('deletes nothing while tracking cannot be stopped, and records on', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const app = await launchWithHistory();
  const before = rows();
  library.stop.mockRejectedValueOnce(new Error('busy'));
  calls = [];
  expect(await app.deleteAllData()).toBe('nothingDeleted');
  expect(rows()).toEqual(before);
  expect(calls).toEqual([]);
  expect(deleteExportFiles).not.toHaveBeenCalled();
  onMotion({ isMoving: true, location: location(7) } as never);
  expect(rows().trip_point).toBe(before.trip_point + 1);
});

const PARTS = {
  'the library positions': () => library.destroyLocations.mockRejectedValueOnce(new Error('no')),
  'the library log': () => library.logger.destroyLog.mockRejectedValueOnce(new Error('no')),
  'what the library left in its files': () =>
    removeTraces.mockRejectedValueOnce(new Error('database is locked')),
  'waiting notifications': () =>
    notifications.cancelAllScheduledNotificationsAsync.mockRejectedValueOnce(new Error('no')),
  'shown notifications': () =>
    notifications.dismissAllNotificationsAsync.mockRejectedValueOnce(new Error('no')),
  'export files': () =>
    deleteExportFiles.mockImplementationOnce(() => {
      throw new Error('no');
    }),
  'the widget': () =>
    updateTimeline.mockImplementation(() => {
      throw new Error('no');
    }),
  'the car pictures': () =>
    deleteCarImages.mockImplementationOnce(() => {
      throw new Error('no');
    }),
  'compacting the database': () => (failing = /VACUUM/),
  'emptying the write-ahead log': () => (failing = /wal_checkpoint/),
  'the tables': () => (failing = /DELETE FROM "trip"/),
};

it.each(Object.keys(PARTS) as (keyof typeof PARTS)[])(
  'says so when %s fails, deletes the rest, and finishes the next time',
  async (part) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const app = await launchWithHistory();
    calls = [];
    PARTS[part]();
    expect(await app.deleteAllData()).toBe('incomplete');
    expect(isEmpty()).toBe(part !== 'the tables');
    expect(notifications.dismissAllNotificationsAsync).toHaveBeenCalled();
    expect(deleteExportFiles).toHaveBeenCalled();

    failing = undefined;
    updateTimeline.mockReset();
    expect(await app.deleteAllData()).toBe('deleted');
    expect(isEmpty()).toBe(true);
    expect(coordinatesOnDisk()).toBe(false);
    expect(widget()).toEqual([NO_CAR]);
  },
);

it('keeps the widget showing the car while the car could not be deleted', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const app = await launchWithHistory();
  failing = /DELETE FROM "trip"/;
  updateTimeline.mockClear(); // the launch without a car
  await app.deleteAllData();
  expect(updateTimeline.mock.calls.flatMap(([entries]) => entries)).not.toContainEqual(
    expect.objectContaining({ props: NO_CAR }),
  );
  expect(deleteCarImages).not.toHaveBeenCalled();
});

it('runs once for two taps', async () => {
  const app = await launchWithHistory();
  calls = [];
  const results = await Promise.all([app.deleteAllData(), app.deleteAllData()]);
  expect(results).toEqual(['deleted', 'deleted']);
  expect(calls).toEqual(['stop', 'destroyLocations', 'destroyLog', 'removeTraces']);
});

it('copies the pictures again for a new car with the same body', async () => {
  const app: App = await launchWithHistory();
  await app.deleteAllData();
  copyCarImages.mockClear();
  app.saveCar(CAR);
  await vi.waitFor(() => expect(widget()?.[0]).toHaveProperty('images'));
  expect(copyCarImages).toHaveBeenCalledOnce();
});

it('clears the widget and its warning at once, though it was sent just before', async () => {
  const app = await launchWithHistory();
  access = STATUS.Denied;
  await app.refreshLocationProblem();
  app.tripStore.addPoint(point(12)); // only the trip in progress: the widget waits 10 minutes
  expect(widget()?.[0]).toHaveProperty('images');
  expect(stored.has('widgetWarning')).toBe(true);

  await app.deleteAllData();

  expect(widget()).toEqual([NO_CAR]);
  expect(stored.size).toBe(0);
});

it('does not send the old car again when location changes while deleting', async () => {
  const app = await launchWithHistory();
  await app.refreshLocationProblem();
  const emptied = () => updateTimeline.mock.calls.length;
  let before = 0;
  library.destroyLocations.mockImplementationOnce(async () => {
    before = emptied();
    access = STATUS.Denied; // as iOS can report at any moment
    await app.refreshLocationProblem();
  });

  await app.deleteAllData();
  await app.refreshLocationProblem();

  expect(emptied()).toBeGreaterThan(before);
  updateTimeline.mock.calls.slice(before).forEach(([entries]) => {
    expect(entries.map(({ props }) => props)).toEqual([NO_CAR]);
  });
});

it('does not say that nothing was deleted when a station card fails', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const app = await launchWithHistory();
  app.questions.subscribe(() => {
    throw new Error('broken card');
  });
  calls = [];
  expect(await app.deleteAllData()).toBe('incomplete');
  expect(isEmpty()).toBe(true);
  expect(calls).toEqual(['stop', 'destroyLocations', 'destroyLog', 'removeTraces']);
});

it('leaves only the numbers of station questions behind', async () => {
  const app = await launchWithHistory();
  await app.deleteAllData();
  expect(sqlite.prepare('SELECT name FROM sqlite_sequence').all()).toEqual([
    { name: 'station_question' },
  ]);
});

/** A deletion that the app is killed in, once the tables are empty. */
async function killedWhileDeleting() {
  const app = await launchWithHistory();
  library.destroyLocations.mockImplementationOnce(() => new Promise(() => {}));
  void app.deleteAllData();
  await vi.waitFor(() => expect(library.destroyLocations).toHaveBeenCalled());
  vi.clearAllMocks();
  calls = [];
}

const DONE = ['stop', 'destroyLocations', 'destroyLog', 'removeTraces'];

it('finishes at the next launch a deletion the app was killed in', async () => {
  await killedWhileDeleting();
  const next = await launch();
  const finished = next.finishDeletion();
  await Promise.all([finished, next.startTrackingIfAllowed()]);
  expect(calls).toEqual(DONE);
  expect(notifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalled();
  expect(deleteExportFiles).toHaveBeenCalled();
  expect(deleteCarImages).toHaveBeenCalled();

  calls = [];
  await (await launch()).finishDeletion(); // done, so not again
  expect(calls).toEqual([]);
});

it('tries again at later launches until every part has worked', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await killedWhileDeleting();
  library.destroyLocations.mockRejectedValueOnce(new Error('no'));
  await (await launch()).finishDeletion();
  calls = [];
  await (await launch()).finishDeletion();
  expect(calls).toEqual(DONE);
});

it('never deletes a car that was saved after an incomplete deletion', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const app = await launchWithHistory();
  library.destroyLocations.mockRejectedValueOnce(new Error('no'));
  expect(await app.deleteAllData()).toBe('incomplete');
  app.saveCar(CAR);
  calls = [];
  const next = await launch();
  await next.finishDeletion();
  expect(calls).toEqual([]);
  expect(next.readHistory()?.car.name).toBe('C 200');

  sqlite.exec('DELETE FROM car'); // the mark is gone, also should there be no car again
  await (await launch()).finishDeletion();
  expect(calls).toEqual([]);
});

it('keeps a car that is saved while an unfinished deletion is about to run', async () => {
  await killedWhileDeleting();
  const next = await launch();
  const finished = next.finishDeletion();
  next.saveCar(CAR);
  await finished;
  expect(next.readHistory()?.car.name).toBe('C 200');
});

it('leaves the widget with a car that is saved while a deletion is being finished', async () => {
  await killedWhileDeleting();
  const next = await launch();
  library.destroyLocations.mockImplementationOnce(async () => {
    next.saveCar(CAR);
    await vi.waitFor(() => expect(widget()?.[0]).toHaveProperty('images'));
  });
  await next.finishDeletion();
  expect(widget()?.[0]).toHaveProperty('images');
});

it('deletes although it cannot note that a deletion is under way', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const app = await launchWithHistory();
  const set = vi.spyOn(stored, 'set').mockImplementation(() => {
    throw new Error('no store');
  });
  expect(await app.deleteAllData()).toBe('deleted');
  expect(isEmpty()).toBe(true);
  set.mockRestore();
});

it('closes the trip in progress and records on when the history cannot be deleted', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const app = await launchWithHistory();
  onMotion({ isMoving: true, location: location(7) } as never);
  failing = /DELETE FROM "trip"/;
  calls = [];
  expect(await app.deleteAllData()).toBe('incomplete');
  expect(calls).toEqual(['stop', 'destroyLocations', 'destroyLog', 'removeTraces', 'start']);
  expect(app.tripStore.openPoints()).toEqual([]);
  expect(app.listTrips()).toHaveLength(2);
  onMotion({ isMoving: true, location: location(20) } as never);
  expect(app.tripStore.openPoints()).toHaveLength(1);
});

it('leaves tracking off after a failed deletion if it was off before', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const app = await launchWithHistory();
  tracking = false;
  failing = /DELETE FROM "trip"/;
  calls = [];
  await app.deleteAllData();
  expect(calls).not.toContain('start');
});
