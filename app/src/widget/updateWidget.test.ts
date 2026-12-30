/// <reference types="node" />
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { beforeEach, expect, it, vi } from 'vitest';
import type { TripPoint } from '../tracking/trip';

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

const updateTimeline = vi.fn();
/** The real widget keeps its content in UserDefaults, which refuses a null anywhere in it. */
const store = (content: object) => {
  if (JSON.stringify(content).includes(':null')) throw new Error('Exception in HostFunction');
};
vi.mock('./FuelWidget', () => ({ default: { updateTimeline } }));
// The real tracker, on stand-ins for the location library and the key-value store.
const provider = { status: 3, accuracyAuthorization: 0, enabled: true };
const ALLOWED = { ...provider };
vi.mock('react-native-background-geolocation', () => ({
  default: {
    getProviderState: async () => ({ ...provider }),
    getState: async () => ({ enabled: false }),
    AuthorizationStatus: { NotDetermined: 0, Always: 3 },
  },
}));
const stored = new Map<string, string>();
const kvStore = {
  getItemSync: vi.fn((key: string) => stored.get(key) ?? null),
  setItemSync: vi.fn((key: string, value: string) => void stored.set(key, value)),
  removeItemSync: vi.fn((key: string) => void stored.delete(key)),
};
vi.mock('expo-sqlite/kv-store', () => ({ default: kvStore }));
const native: { FuelBridge?: object } = {};
vi.mock('react-native', () => ({ NativeModules: native }));
const copyCarImages = vi.fn(async (body: string) => ({ low: body + '.png' }));
vi.mock('./pictures', () => ({ copyCarImages }));

const NOW = new Date(2026, 11, 24, 12, 0).getTime();
const HOUR = 3_600_000;
const CAR = {
  name: 'C 200',
  bodyType: 'sedan',
  tankLitres: 50,
  averageConsumption: 7,
} as const;

/** 2 km of driving at 72 km/h. */
const drive = (startedAt: number): TripPoint[] =>
  Array.from({ length: 11 }, (_, i) => ({
    id: `${startedAt}-${i}`,
    time: startedAt + i * 10_000,
    latitude: 41 + (i * 0.2) / 111.195,
    longitude: 29,
    accuracy: 5,
    speed: 20,
  }));

/** Loads the app as a launch does, on the database as it is. */
async function launch() {
  vi.resetModules();
  const history = await import('../db/history');
  const tracking = await import('../tracking/store');
  const tracker = await import('../tracking/tracker');
  const pause = await import('../tracking/pause');
  const { startWidgetUpdates } = await import('./updateWidget');
  await startWidgetUpdates();
  return { ...history, ...tracking, ...tracker, ...pause };
}
type App = Awaited<ReturnType<typeof launch>>;

/** The car, filled up to the top yesterday. */
async function launchWithCar() {
  const app = await launch();
  app.saveCar(CAR);
  app.fillUps.add({ time: NOW - 24 * HOUR, litres: 30, full: true });
  await vi.waitFor(() => expect(sent()).toHaveProperty('images'));
  return app;
}

function finishTrip(app: App, startedAt = NOW - HOUR) {
  drive(startedAt).forEach((point) => app.tripStore.addPoint(point));
  app.tripStore.closeOpenPoints({
    startedAt,
    endedAt: startedAt + 100_000,
    distanceKm: 100,
    averageMovingKmh: 100,
  });
}

/** What the widget was sent last. */
const sent = () => updateTimeline.mock.lastCall?.[0][0].props;

beforeEach(() => {
  sqlite = new DatabaseSync(':memory:');
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  updateTimeline.mockReset().mockImplementation(store);
  copyCarImages.mockClear();
  Object.assign(provider, ALLOWED);
  stored.clear();
  kvStore.getItemSync.mockReset().mockImplementation((key) => stored.get(key) ?? null);
  kvStore.setItemSync.mockReset().mockImplementation((key, value) => void stored.set(key, value));
  kvStore.removeItemSync.mockReset().mockImplementation((key) => void stored.delete(key));
});

it('asks for a car while there is none, also in place of an earlier car', async () => {
  const app = await launch();
  expect(sent()).toEqual({ label: 'Aracını eklemek için aç' });
  finishTrip(app);
  expect(app.listTrips()[0].widgetSentAt).toBeNull();

  app.saveCar(CAR);
  app.levelReadings.add({ time: NOW, level: 0.5 });
  await vi.waitFor(() => expect(sent()).toMatchObject({ name: 'C 200', percent: '%50' }));
  expect(updateTimeline.mock.lastCall![0].length).toBeGreaterThan(1); // with later texts

  sqlite.exec('DELETE FROM car; DELETE FROM level_reading'); // as deleting all data does
  app.setNotMyCar(app.listTrips()[0].id, false); // any change
  // Nothing of the old car may be left to show up at midnight.
  expect(updateTimeline.mock.lastCall![0]).toEqual([
    { date: expect.any(Date), props: { label: 'Aracını eklemek için aç' } },
  ]);
});

it('asks for a car once, not again for every point of a trip without one', async () => {
  const app = await launch();
  drive(NOW - HOUR).forEach((point) => app.tripStore.addPoint(point));
  for (let minute = 1; minute <= 30; minute++) {
    vi.setSystemTime(NOW + minute * MINUTE);
    addPoint(app);
  }
  expect(updateTimeline).toHaveBeenCalledTimes(1);
});

it('asks for a car again after that could not be sent', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  updateTimeline.mockImplementationOnce(() => {
    throw new Error('no widget');
  });
  const app = await launch();
  addPoint(app);
  addPoint(app);
  expect(updateTimeline).toHaveBeenCalledTimes(2);
  expect(sent()).toEqual({ label: 'Aracını eklemek için aç' });
  log.mockRestore();
});

it('sends a car saved again right after there was none', async () => {
  const app = await launch();
  app.saveCar(CAR);
  await vi.waitFor(() => expect(sent()).toHaveProperty('images'));
  sqlite.exec('DELETE FROM car');
  app.setNotMyCar(1, false); // any change
  app.saveCar(CAR);
  expect(sent()).toHaveProperty('images');
});

it('sends the car and its pictures as soon as it is saved, and again when it changes', async () => {
  const log = vi.spyOn(console, 'error');
  const app = await launch();
  app.saveCar(CAR);
  await vi.waitFor(() => expect(sent()).toHaveProperty('images'));
  expect(sent()).toMatchObject({
    name: 'C 200',
    range: '',
    images: { low: 'sedan.png' },
  });
  expect(log).not.toHaveBeenCalled();

  app.saveCar({ ...CAR, name: 'Duster', bodyType: 'suv' });
  await vi.waitFor(() => expect(sent()).toMatchObject({ images: { low: 'suv.png' } }));
  expect(sent()).toMatchObject({ name: 'Duster' });
});

it('sends what a fill-up, a level reading and an odometer reading changed', async () => {
  const app = await launchWithCar();
  expect(sent()).toMatchObject({ range: '~710', percent: '%100', low: false });

  app.levelReadings.add({ time: NOW - 2 * HOUR, level: 0.125 });
  expect(sent()).toMatchObject({ range: '~90', percent: '%13', low: true });

  app.fillUps.add({ time: NOW - HOUR, litres: 10, full: false });
  expect(sent()).toMatchObject({ range: '~230', percent: '%33' });

  app.odometerReadings.add({ time: NOW - 3 * HOUR, km: 1000 });
  app.odometerReadings.add({ time: NOW, km: 1100 });
  expect(sent()).toMatchObject({ range: '~170', updated: 'Güncelleme 12:00' });
});

it('sends a finished trip at once, saves when, and sends a trip marked "Başka araç"', async () => {
  const app = await launchWithCar();
  finishTrip(app);
  // 100 km on the highway took about 6 of the 50 L, and highway driving reaches further.
  expect(sent()).toMatchObject({ range: '~740', percent: '%88' });
  const sentAt = Date.now();
  expect(app.listTrips()[0].widgetSentAt).toBe(sentAt);

  vi.setSystemTime(NOW + HOUR);
  app.setNotMyCar(app.listTrips()[0].id, true);
  expect(sent()).toMatchObject({ range: '~710', percent: '%100' });
  expect(app.listTrips()[0].widgetSentAt).toBe(sentAt); // when the trip was first sent
});

it('sends the current content when the app starts again', async () => {
  finishTrip(await launchWithCar());
  updateTimeline.mockReset();
  await launch();
  await vi.waitFor(() => expect(sent()).toMatchObject({ range: '~740' }));
});

it('saves the trip when the widget cannot be updated, and only logs that', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const app = await launchWithCar();
  updateTimeline.mockImplementation(() => {
    throw new Error('no widget');
  });
  finishTrip(app);
  expect(app.listTrips()).toMatchObject([{ distanceKm: 100, widgetSentAt: null }]);
  expect(log).toHaveBeenCalledWith('Widget not updated', expect.any(Error));
  log.mockRestore();
});

it('tries the pictures again after they could not be copied', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  copyCarImages.mockRejectedValueOnce(new Error('disk full'));
  const app = await launch();
  updateTimeline.mockClear(); // the launch without a car
  app.saveCar(CAR);
  await vi.waitFor(() => expect(log).toHaveBeenCalled());
  expect(updateTimeline).not.toHaveBeenCalled();

  app.levelReadings.add({ time: NOW, level: 0.5 });
  await vi.waitFor(() => expect(sent()).toMatchObject({ percent: '%50' }));
  log.mockRestore();
});

const MINUTE = 60_000;

/** Records one more point of the trip in progress, at the time it is now. */
function addPoint(app: App) {
  const [point] = drive(Date.now());
  app.tripStore.addPoint(point);
}

/** The widget was sent the car at about NOW, and a trip is in progress. */
async function onTheRoad() {
  const app = await launchWithCar();
  // A little after NOW: waiting for the pictures moves the fake clock.
  const sentAt = updateTimeline.mock.lastCall![0][0].date.getTime() as number;
  updateTimeline.mockClear(); // count from here on
  drive(NOW - HOUR).forEach((point) => app.tripStore.addPoint(point));
  expect(updateTimeline).not.toHaveBeenCalled();
  return { app, sentAt };
}

it.each([
  [10 * MINUTE - 1, 0],
  [10 * MINUTE, 1],
])('holds new points back for 10 minutes: after %i ms it has sent %i times', async (ms, times) => {
  const { app, sentAt } = await onTheRoad();
  vi.setSystemTime(sentAt + ms);
  addPoint(app);
  expect(updateTimeline).toHaveBeenCalledTimes(times);
});

it('sends a trip that ends within the 10 minutes, and an entry, at once', async () => {
  const { app } = await onTheRoad();
  app.levelReadings.add({ time: NOW - 2 * HOUR, level: 0.5 });
  expect(updateTimeline).toHaveBeenCalledTimes(1);

  vi.setSystemTime(NOW + MINUTE);
  app.tripStore.closeOpenPoints({
    startedAt: NOW - HOUR,
    endedAt: NOW - HOUR + 100_000,
    distanceKm: 100,
    averageMovingKmh: 100,
  });
  expect(updateTimeline).toHaveBeenCalledTimes(2);
  expect(app.listTrips()[0].widgetSentAt).toBe(NOW + MINUTE);
});

it('does not hold points back after the clock was moved back', async () => {
  const { app } = await onTheRoad();
  vi.setSystemTime(NOW - HOUR);
  addPoint(app);
  expect(updateTimeline).toHaveBeenCalledTimes(1);
});

it('sends the later texts along, starting now', async () => {
  await launchWithCar();
  const entries = updateTimeline.mock.lastCall![0];
  expect(entries[0].date.getTime()).toBeLessThanOrEqual(Date.now()); // never in the future
  expect(entries[1]).toMatchObject({
    date: new Date(2026, 11, 25),
    props: { stamp: '23 Aralık 12:00', images: { low: 'sedan.png' } },
  });
});

/** iOS answers this from now on, and the app reads it. */
async function iosSays(app: App, state: Partial<typeof provider>) {
  Object.assign(provider, ALLOWED, state);
  await app.refreshLocationProblem();
}
const DENIED = { status: 2 };
const REDUCED = { accuracyAuthorization: 1 };

it('warns at once when location goes off during a trip, and takes the warning back at once', async () => {
  const { app } = await onTheRoad();
  await iosSays(app, DENIED);
  expect(sent()).toMatchObject({ updated: 'Konum kapalı', stamp: 'Konum kapalı', percent: '%100' });
  expect(updateTimeline.mock.lastCall![0]).toHaveLength(1); // no later "dün" over the warning

  await iosSays(app, REDUCED);
  expect(sent()).toMatchObject({ updated: 'Konum sınırlı' });
  await iosSays(app, {});
  expect(sent()).toMatchObject({ updated: expect.stringMatching(/^Güncelleme /) });
  expect(updateTimeline).toHaveBeenCalledTimes(3);
});

it('keeps the warning after a new launch, until iOS has answered', async () => {
  await iosSays(await launchWithCar(), DENIED);
  updateTimeline.mockReset();
  const app = await launch(); // for example in the background, without a screen
  await vi.waitFor(() => expect(sent()).toMatchObject({ updated: 'Konum kapalı' }));
  app.levelReadings.add({ time: NOW, level: 0.5 });
  expect(sent()).toMatchObject({ percent: '%50', updated: 'Konum kapalı' });

  await iosSays(app, {}); // allowed again meanwhile
  expect(sent()).toMatchObject({ updated: 'Güncelleme 12:00' });
  updateTimeline.mockReset();
  await launch();
  await vi.waitFor(() => expect(sent()).toMatchObject({ updated: 'Güncelleme 12:00' }));
});

it('says at once that tracking is off, over a location warning, and takes it back', async () => {
  const { app } = await onTheRoad();
  app.setPaused(true);
  expect(sent()).toMatchObject({ updated: 'Takip kapalı', stamp: 'Takip kapalı' });
  await iosSays(app, DENIED);
  expect(sent()).toMatchObject({ updated: 'Takip kapalı' });
  app.setPaused(false);
  expect(sent()).toMatchObject({ updated: 'Konum kapalı' });
});

it('does not keep the pause as the warning for the next launch', async () => {
  const app = await launchWithCar();
  app.setPaused(true);
  await launch(); // still paused
  await vi.waitFor(() => expect(sent()).toMatchObject({ updated: 'Takip kapalı' }));
  stored.delete('trackingPaused'); // switched on again, with iOS yet to answer after a launch
  updateTimeline.mockReset();
  await launch();
  await vi.waitFor(() => expect(sent()).toMatchObject({ updated: 'Güncelleme dün 12:00' }));
});

it('only logs a widget that cannot take the warning, and tells the other listeners', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const app = await launchWithCar();
  updateTimeline.mockImplementation(() => {
    throw new Error('no widget');
  });
  await iosSays(app, DENIED);
  expect(app.currentLocationProblem()).toBe('refused');
  expect(log).toHaveBeenCalledWith('Widget not updated', expect.any(Error));
  log.mockRestore();
});

it('forgets the warning without a car, so that the next one starts without it', async () => {
  const app = await launchWithCar();
  await iosSays(app, DENIED);
  sqlite.exec('DELETE FROM car; DELETE FROM level_reading'); // as deleting all data does
  app.setNotMyCar(1, false); // any change
  expect(stored.has('widgetWarning')).toBe(false);

  const next = await launch();
  updateTimeline.mockClear();
  next.saveCar(CAR);
  next.levelReadings.add({ time: NOW, level: 0.5 });
  await vi.waitFor(() => expect(sent()).toMatchObject({ percent: '%50' }));
  expect(updateTimeline.mock.calls.flatMap(([entries]) => entries[0].props.stamp)).not.toContain(
    'Konum kapalı',
  );
});

it('sends the widget and notes when, although the warning cannot be kept', async () => {
  const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const broken = () => {
    throw new Error('no store');
  };
  const app = await launchWithCar();
  await iosSays(app, DENIED);
  kvStore.getItemSync.mockImplementation(broken);
  kvStore.setItemSync.mockImplementation(broken);
  kvStore.removeItemSync.mockImplementation(broken);

  finishTrip(app);
  expect(sent()).toMatchObject({ updated: 'Konum kapalı', percent: '%88' });
  expect(app.listTrips()[0].widgetSentAt).toBe(Date.now());
  // What was sent is remembered: a point right after it is held back.
  updateTimeline.mockClear();
  addPoint(app);
  expect(updateTimeline).not.toHaveBeenCalled();

  const next = await launch(); // the read fails too, before iOS has answered
  await vi.waitFor(() => expect(sent()).toMatchObject({ percent: '%88' }));
  sqlite.exec('DELETE FROM car');
  next.setNotMyCar(1, false);
  expect(sent()).toEqual({ label: 'Aracını eklemek için aç' });
  expect(log).toHaveBeenCalled();
  log.mockRestore();
});

it('leaves the widgets of widget-extension alone', async () => {
  native.FuelBridge = {};
  try {
    vi.resetModules();
    const { startWidgetUpdates, clearWidget } = await import('./updateWidget');
    await startWidgetUpdates();
    clearWidget();
    expect(updateTimeline).not.toHaveBeenCalled();
  } finally {
    delete native.FuelBridge;
  }
});
