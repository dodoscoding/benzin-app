/// <reference types="node" />
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import type { TripPoint } from '../tracking/trip';
import type { StationNotifier } from './stationQuestions';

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

vi.mock('expo-sqlite/kv-store', () => ({
  default: { getItemSync: () => null, setItemSync() {}, removeItemSync() {} },
}));

/** The moment of the first stop in every drive. Drives give their times in seconds from here. */
const STOP = new Date(2026, 11, 23, 14, 20).getTime();
const MINUTE = 60;
const HOUR = 60 * MINUTE;
const WEEK = 7 * 24 * HOUR;
const M_PER_DEGREE = 111_195;
const CAR = { name: 'C 200', bodyType: 'sedan', tankLitres: 50, averageConsumption: 7.2 } as const;

// Made-up stations on one straight road: the second is next door, the third is 5 km further on.
const STATIONS = [0, 100, 5000].map((metres) => [35 + metres / M_PER_DEGREE, 33] as const);

/** A point `metres` along the road from the first station. */
function at(seconds: number, metres: number, speed = 20, accuracy = 5): TripPoint {
  return {
    id: `${seconds}/${metres}`,
    time: STOP + seconds * 1000,
    latitude: 35 + metres / M_PER_DEGREE,
    longitude: 33,
    accuracy,
    speed,
  };
}

/** Real driving towards the first station: 1 km at 72 km/h. */
const ARRIVE = [-50, -40, -30, -20, -10].map((seconds) => at(seconds, seconds * 20));
const PARK = at(0, 10, 3);

/** Loads the app as a launch does, on the database as it is. */
async function launch({ moving = true, car = true } = {}) {
  vi.resetModules();
  const history = await import('../db/history');
  const fleet = await import('../db/fleet');
  const { tripStore } = await import('../tracking/store');
  const { TripRecorder } = await import('../tracking/recorder');
  const { nearestStation } = await import('./nearestStation');
  const { createStationQuestions, withStationQuestions } = await import('./stationQuestions');
  if (car && !history.readHistory()) history.saveCar(CAR);
  const lookup = vi.fn((point: TripPoint | { latitude: number; longitude: number }) =>
    nearestStation(point, STATIONS),
  );
  const notifier = { schedule: vi.fn<StationNotifier['schedule']>(), cancel: vi.fn() };
  const questions = createStationQuestions(lookup, notifier);
  const recorder = new TripRecorder(withStationQuestions(tripStore, questions), () => {});
  recorder.resume(moving, Date.now());
  return {
    ...history,
    ...fleet,
    tripStore,
    questions,
    notifier,
    lookup,
    recorder,
    /** Each point arrives at its own time, unless the clock is already past it. */
    play(...points: TripPoint[]) {
      for (const point of points) {
        vi.setSystemTime(Math.max(Date.now(), point.time));
        recorder.point(point);
      }
    },
    /** When the car stopped, in seconds, for each question the driver sees. */
    asked: () => questions.read().map(({ stoppedAt }) => (stoppedAt - STOP) / 1000),
    /** For each scheduled notification: when the car stopped and when it is shown, in seconds. */
    scheduled: () =>
      notifier.schedule.mock.calls.map(([{ stoppedAt }, at]) =>
        [stoppedAt, at].map((time) => (time - STOP) / 1000),
      ),
    /** When the car stopped, for each notification that was scheduled and then cancelled. */
    async cancelled() {
      await Promise.resolve();
      return notifier.cancel.mock.calls.map(([id]) => {
        const call = notifier.schedule.mock.calls.find(([question]) => question.id === id);
        return call && (call[0].stoppedAt - STOP) / 1000;
      });
    },
  };
}

let log: MockInstance;
const clock = (seconds: number) => vi.setSystemTime(STOP + seconds * 1000);

beforeEach(() => {
  sqlite = new DatabaseSync(':memory:');
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  clock(-50);
  log = vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  // Failures are only logged, so a test must not pass by accident because of one.
  expect(log).not.toHaveBeenCalled();
  log.mockRestore();
});

it('asks about a 5-minute stop, 3 minutes after it began', async () => {
  const app = await launch();
  app.play(...ARRIVE, PARK, at(20, 20, 1));
  clock(3 * MINUTE - 0.001);
  expect(app.asked()).toEqual([]);
  clock(3 * MINUTE);
  expect(app.asked()).toEqual([0]);
  app.play(at(5 * MINUTE, 40, 5), at(5 * MINUTE + 20, 400));
  expect(app.asked()).toEqual([0]);
});

it('schedules one notification when the stop begins, for 3 minutes later', async () => {
  const app = await launch();
  app.play(...ARRIVE);
  expect(app.scheduled()).toEqual([]);
  app.play(PARK);
  expect(app.scheduled()).toEqual([[0, 3 * MINUTE]]);
  app.play(at(20, 20, 1));
  clock(3 * MINUTE);
  const { id, stoppedAt, dueAt } = app.questions.read()[0];
  expect(app.notifier.schedule).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ id, stoppedAt, dueAt }),
    dueAt,
  );
  // Ignoring it, leaving and a restart bring no second one, and the card stays.
  app.play(at(5 * MINUTE, 400));
  clock(HOUR);
  expect(app.asked()).toEqual([0]);
  expect(app.scheduled()).toHaveLength(1);
  expect(await app.cancelled()).toEqual([]);
  expect((await launch()).scheduled()).toEqual([]);
});

it('does not ask when the car passes, waits at a red light, or leaves within 3 minutes', async () => {
  const passing = await launch();
  passing.play(...ARRIVE, at(0, 10), at(10, 210));
  clock(10 * MINUTE);
  expect(passing.asked()).toEqual([]);

  clock(30 * MINUTE);
  const light = await launch();
  const later = (p: TripPoint) => ({ ...p, id: `2-${p.id}`, time: p.time + 40 * MINUTE * 1000 });
  light.play(...[...ARRIVE, PARK, at(45, 30, 5), at(60, 200)].map(later));
  clock(60 * MINUTE);
  expect(light.asked()).toEqual([]);
});

it('asks about a quick fill-up, but only on the card', async () => {
  const app = await launch();
  app.play(...ARRIVE, PARK, at(110, 30, 4), at(125, 200));
  expect(await app.cancelled()).toEqual([0]);
  clock(5 * MINUTE);
  expect(app.asked()).toEqual([0]);
});

it.each([
  ['a red light in front of the station', [PARK, at(95, 30, 5), at(110, 200)]],
  ['a longer wait that is not at the pump', [at(0, -60, 3), at(150, -45, 5), at(165, 160)]],
  ['a crawling queue', [-60, -20, 20, 60, 100, 140, 180].map((m, i) => at(i * 25, m, 1.6))],
  ['lost points', [PARK, at(150, 400)]],
])('does not take %s for a quick fill-up', async (_, points) => {
  const app = await launch();
  app.play(...ARRIVE, ...points);
  clock(10 * MINUTE);
  expect(app.asked()).toEqual([]);
});

describe('when iOS wakes the app late', () => {
  /** A drive that ended `metres` from the station, then the points of the next one. */
  async function next(metres: number, points: TripPoint[]) {
    const app = await launch();
    app.play(...[-60, -50, -40, -30, -20].map((s) => at(s, metres + (s + 20) * 20)));
    app.recorder.motion(false, at(-10, metres, 0));
    clock(HOUR);
    app.recorder.motion(true, points[0]);
    app.play(...points.slice(1));
    clock(HOUR + 10 * MINUTE);
    return app;
  }
  const from = (seconds: number, metres: number, speed?: number) =>
    at(HOUR + seconds, metres, speed);
  const FILL = [from(0, 10, 3), from(150, 25, 5), from(155, 60, 8), from(160, 110, 10)];
  const AWAY = [from(165, 200), from(175, 400), from(185, 600), from(200, 900)];

  it('asks once about a stop that the recording began in', async () => {
    const app = await next(-900, [...FILL, ...AWAY]);
    expect(app.asked()).toEqual([HOUR]);
    expect(app.scheduled()).toEqual([]);
  });
  it('does not ask when the car was parked there all along', async () => {
    expect((await next(20, [...FILL, ...AWAY])).asked()).toEqual([]);
  });
  it('does not ask about a walk past the station before driving off elsewhere', async () => {
    const walk = [from(0, 10, 1.2), from(150, 60, 1.2), from(300, 300, 1.2)];
    const app = await next(-900, [...walk, from(320, 420), from(330, 600), from(340, 900)]);
    expect(app.asked()).toEqual([]);
  });
});

it('cancels the notification when the car leaves within 3 minutes', async () => {
  const app = await launch();
  app.play(...ARRIVE, PARK, at(60, 140, 5));
  expect(await app.cancelled()).toEqual([]);
  app.play(at(70, 200));
  expect(await app.cancelled()).toEqual([0]);
});

it('cancels the notification of a question that is answered, and only that one', async () => {
  const { app, ids } = await twoQuestions();
  app.questions.addFillUp(ids[1], { time: STOP, litres: 90, full: true });
  expect(await app.cancelled()).toEqual([]); // refused, so the question is still open
  app.questions.addFillUp(ids[1], { time: STOP, litres: 20, full: true });
  expect(await app.cancelled()).toEqual([20 * MINUTE]);
  app.questions.decline(ids[0]);
  expect(await app.cancelled()).toEqual([20 * MINUTE, 0]);
});

it('cancels the notification when a fill-up is typed by hand, and schedules none after one', async () => {
  const app = await launch();
  app.play(...ARRIVE, PARK);
  clock(MINUTE);
  app.fillUps.add({ time: Date.now(), litres: 20, full: true });
  expect(await app.cancelled()).toEqual([0]);
  app.play(at(2 * MINUTE, 400), at(4 * MINUTE, 4990, 3)); // a stop within 30 minutes of that fill-up
  expect(app.scheduled()).toEqual([[0, 3 * MINUTE]]);
});

it('cancels the notification when the trip is marked "Başka araç"', async () => {
  const app = await launch();
  app.play(...ARRIVE, PARK);
  clock(MINUTE);
  app.recorder.motion(false, at(MINUTE, 10, 0));
  app.setNotMyCar(app.readHistory()!.trips[0].id!, true);
  expect(await app.cancelled()).toEqual([0]);
});

it('removes the notification after 7 days, also at launch', async () => {
  const app = await launch();
  app.play(...ARRIVE, PARK, at(6 * MINUTE, 400), at(20 * MINUTE, 4990, 3));
  clock(WEEK);
  app.questions.read();
  expect(await app.cancelled()).toEqual([0]);
  const [, [second]] = app.notifier.schedule.mock.calls;
  clock(WEEK + 20 * MINUTE);
  const next = await launch();
  await next.cancelled();
  expect(next.notifier.cancel).toHaveBeenCalledExactlyOnceWith(second.id);
});

it('keeps the notification when closing its question fails', async () => {
  const app = await launch();
  app.play(...ARRIVE, PARK);
  // Deleting the question succeeds, but the rest of the same transaction doesn't.
  sqlite.exec(`CREATE TRIGGER broken BEFORE DELETE ON latest_stop
               BEGIN SELECT RAISE(ABORT, 'broken'); END`);
  app.play(at(70, 200));
  expect(log).toHaveBeenCalledOnce();
  log.mockClear();
  expect(await app.cancelled()).toEqual([]);
  sqlite.exec('DROP TRIGGER broken');
  app.play(at(80, 300));
  expect(await app.cancelled()).toEqual([0]);
  expect(app.asked()).toEqual([]);
});

it.each([
  ['on time', 0, 3 * MINUTE],
  ['5 seconds before it is due', 3 * MINUTE - 5, 3 * MINUTE],
  ['just before it is due', 3 * MINUTE - 1, 3 * MINUTE + 4],
  ['when it is due', 3 * MINUTE, 3 * MINUTE + 5],
  ['3 minutes after it was due', 6 * MINUTE, 6 * MINUTE + 5],
  ['later than that', 6 * MINUTE + 0.001, null],
])('schedules a stop that arrives %s', async (_, arrives, shown) => {
  const app = await launch();
  app.play(...ARRIVE);
  clock(arrives);
  app.play(PARK);
  expect(app.scheduled()).toEqual(shown === null ? [] : [[0, shown]]);
  clock(10 * MINUTE);
  expect(app.asked()).toEqual([0]);
});

it('schedules nothing that stays when points delivered together show that the car left', async () => {
  const app = await launch();
  clock(4 * MINUTE);
  app.play(...ARRIVE, PARK, at(2 * MINUTE, 200));
  expect(app.scheduled()).toEqual([[0, 4 * MINUTE + 5]]);
  expect(await app.cancelled()).toEqual([0]);
});

it.each([
  ['cancels a notification that is not shown yet', 5 * MINUTE + 44.999, [0]],
  ['leaves one that was already shown', 5 * MINUTE + 45, []],
])('%s when a point shows that the car left after 3 minutes', async (_, arrives, cancelled) => {
  const app = await launch();
  clock(5 * MINUTE + 40);
  app.play(...ARRIVE, PARK);
  expect(app.scheduled()).toEqual([[0, 5 * MINUTE + 45]]);
  clock(arrives);
  app.play(at(3 * MINUTE + 10, 400));
  expect(await app.cancelled()).toEqual(cancelled);
  expect(app.asked()).toEqual([0]);
});

it('shows only the card when the car is known to have left already', async () => {
  const app = await launch();
  app.play(...ARRIVE, at(4 * MINUTE, 200), PARK);
  expect(app.asked()).toEqual([0]);
  expect(app.scheduled()).toEqual([]);
});

it('finds a question by its id while it is open, also just before it is due', async () => {
  const app = await launch();
  app.play(...ARRIVE, PARK);
  clock(3 * MINUTE - 1); // iOS can show the notification up to a second early
  const [question] = app.notifier.schedule.mock.calls[0];
  expect(app.questions.find(question.id)).toMatchObject(question);
  app.questions.decline(question.id);
  expect(app.questions.find(question.id)).toBeUndefined();
});

it.each([
  ['slower than 20 km/h', at(0, 10, 19.9 / 3.6), [0]],
  ['at 20 km/h', at(0, 10, 20 / 3.6), []],
  ['at an unknown speed', at(0, 10, -1), []],
  ['within 75 m', at(0, -74.9, 3), [0]],
  ['beyond 75 m', at(0, -75.1, 3), []],
  ['known to 50 m', at(0, 10, 3, 50), [0]],
  ['known to more than 50 m', at(0, 10, 3, 51), []],
])('begins a stop with a point %s: %j', async (_, point, asked) => {
  const app = await launch();
  app.play(...ARRIVE, point);
  clock(5 * MINUTE);
  expect(app.asked()).toEqual(asked);
});

it.each([
  ['150 m away', at(100, 149.9), [0]],
  ['more than 150 m away', at(100, 150.1), []],
  ['more than 150 m away, but inaccurate', at(100, 150.1, 20, 51), [0]],
  ['away just before 3 minutes', at(3 * MINUTE - 0.001, 200), []],
  ['away at 3 minutes', at(3 * MINUTE, 200), [0]],
])('decides by a point %s', async (_, point, asked) => {
  const app = await launch();
  app.play(...ARRIVE, PARK, point);
  clock(5 * MINUTE);
  expect(app.asked()).toEqual(asked);
});

it('asks once in a slow queue, and not about a second station next door', async () => {
  const app = await launch();
  app.play(...ARRIVE, PARK);
  for (let i = 1; i <= 40; i++) app.play(at(i * 20, 10 + i * 3, 1)); // 13 minutes, up to 130 m on
  expect(app.asked()).toEqual([0]);
});

it('keeps the question when the stop ends the trip, also when that trip is not kept', async () => {
  for (const [approach, trips] of [
    [ARRIVE, 1],
    [ARRIVE.slice(-3), 0], // under 500 m, so the trip and its points are deleted
  ] as const) {
    sqlite = new DatabaseSync(':memory:');
    vi.setSystemTime(approach[0].time);
    const app = await launch();
    app.play(...approach, PARK);
    clock(5 * MINUTE);
    app.recorder.motion(false, at(5 * MINUTE, 10, 0));
    expect(app.readHistory()?.trips).toHaveLength(trips);
    expect(app.tripStore.openPoints()).toEqual([]);
    expect(app.asked()).toEqual([0]);
  }
});

it('asks nothing new at the station until the car has left it, also in the next trip', async () => {
  const app = await launch();
  app.play(...ARRIVE, PARK);
  clock(5 * MINUTE);
  app.recorder.motion(false, at(5 * MINUTE, 10, 0));
  // The next trip circles the station, then waits there again.
  clock(20 * MINUTE);
  app.recorder.motion(true, at(20 * MINUTE, 20));
  app.play(at(20.2 * MINUTE, 100), at(20.4 * MINUTE, 140), at(20.6 * MINUTE, 10, 2));
  clock(30 * MINUTE);
  expect(app.asked()).toEqual([0]);

  app.play(at(31 * MINUTE, 160), at(32 * MINUTE, 10, 2));
  clock(40 * MINUTE);
  expect(app.asked()).toEqual([0, 32 * MINUTE]);
});

it('asks about two stops in one trip', async () => {
  const app = await launch();
  app.play(...ARRIVE, PARK, at(6 * MINUTE, 400), at(10 * MINUTE, 4990, 3));
  expect(app.asked()).toEqual([0]);
  clock(13 * MINUTE);
  expect(app.asked()).toEqual([0, 10 * MINUTE]);
});

it('survives a restart during the stop', async () => {
  (await launch()).play(...ARRIVE, PARK);
  clock(2 * MINUTE);
  const next = await launch();
  next.play(at(2 * MINUTE, 20, 1));
  expect(next.asked()).toEqual([]);
  clock(3 * MINUTE);
  expect(next.asked()).toEqual([0]);
  expect((await launch()).asked()).toEqual([0]);

  // Leaving is noticed after a restart too.
  clock(30 * MINUTE);
  const last = await launch();
  last.play(at(170, 200));
  expect(last.asked()).toEqual([]);
});

it('ignores a walk past a station, and walking to the till changes nothing', async () => {
  const app = await launch();
  app.play(...[-60, -40, -20, 0, 20, 40].map((metres, i) => at(i * 14, metres, 1.4)));
  clock(10 * MINUTE);
  expect(app.asked()).toEqual([]);
  app.recorder.motion(false, at(10 * MINUTE, 40, 0));

  const drive = [...ARRIVE, PARK, at(60, 30, 1.4), at(90, 45, 1.2), at(150, 15, 1.4)];
  app.recorder.motion(true, at(15 * MINUTE, -1200));
  app.play(...drive.map((p) => ({ ...p, id: `2-${p.id}`, time: p.time + 20 * MINUTE * 1000 })));
  clock(30 * MINUTE);
  expect(app.asked()).toEqual([20 * MINUTE]);
});

it('gives the same result when points are delivered late', async () => {
  const stay = [...ARRIVE, PARK, at(20, 20, 1), at(6 * MINUTE, 400)];
  const leave = [...ARRIVE, PARK, at(20, 20, 1), at(2 * MINUTE, 200)];
  for (const [drive, asked] of [
    [stay, [0]],
    [leave, []],
  ] as const) {
    sqlite = new DatabaseSync(':memory:');
    vi.setSystemTime(STOP + 7 * MINUTE * 1000);
    const app = await launch();
    app.play(...drive);
    expect(app.asked()).toEqual(asked);
  }
});

it('is not misled by points that arrive out of order', async () => {
  // A point from before the stop neither removes the question nor forgets the stop.
  const app = await launch();
  app.play(...ARRIVE.slice(1), PARK, ARRIVE[0], at(20, 20, 1));
  clock(5 * MINUTE);
  expect(app.asked()).toEqual([0]);

  // Also when a new trip starts there and circles the station.
  app.recorder.motion(false, at(5 * MINUTE, 10, 0));
  app.recorder.motion(true, at(5.1 * MINUTE, 20));
  app.play(at(5.2 * MINUTE, 100), at(5.3 * MINUTE, 140), at(5.4 * MINUTE, 10, 2));
  clock(10 * MINUTE);
  expect(app.asked()).toEqual([0]);
});

it('starts no second stop with points that arrive after the car left', async () => {
  const app = await launch();
  app.play(...ARRIVE, PARK);
  // Points of the stop that arrive after the car left it don't start another one.
  app.play(at(6 * MINUTE, 400), at(40, 25, 1), at(-2, -10, 5));
  clock(20 * MINUTE);
  expect(app.asked()).toEqual([0]);

});

it.each([
  ['before 3 minutes', 2 * MINUTE, []],
  ['later', 4 * MINUTE, [0]],
])('knows the car left %s when that point arrives before the stop', async (_, left, asked) => {
  const app = await launch();
  app.play(...ARRIVE, at(left, 200), PARK);
  clock(5 * MINUTE);
  expect(app.asked()).toEqual(asked);
  // The stop is over, so the next one there counts.
  app.play(at(6 * MINUTE, 10, 3));
  clock(10 * MINUTE);
  expect(app.asked()).toEqual([...asked, 6 * MINUTE]);
});

it('asks when the driving before the stop arrives after it', async () => {
  const app = await launch();
  app.play(PARK, ...ARRIVE, at(20, 20, 1));
  clock(5 * MINUTE);
  expect(app.asked()).toEqual([0]);
});

it('takes the time of the stop from an accurate point', async () => {
  const app = await launch();
  app.play(...ARRIVE, at(-5, 10, 3, 60), PARK);
  clock(5 * MINUTE);
  expect(app.asked()).toEqual([0]);
});

it('asks only while a trip is recorded and with a car saved', async () => {
  const app = await launch({ car: false });
  app.play(...ARRIVE, PARK);
  clock(5 * MINUTE);
  expect(app.asked()).toEqual([]);

  sqlite = new DatabaseSync(':memory:');
  clock(-50);
  const parked = await launch({ moving: false });
  parked.play(...ARRIVE, PARK);
  clock(5 * MINUTE);
  expect(parked.asked()).toEqual([]);
});

it('keeps recording when station questions fail', async () => {
  const app = await launch();
  app.lookup.mockImplementation(() => {
    throw new Error('broken lookup');
  });
  app.play(...ARRIVE, PARK, at(20, 20, 1));
  expect(app.tripStore.openPoints()).toHaveLength(7);
  expect(log).toHaveBeenCalledTimes(2); // one for each slow point
  log.mockClear();
});

/** Two open questions: about the first stop, and about another one 20 minutes later. */
async function twoQuestions() {
  const app = await launch();
  app.play(...ARRIVE, PARK, at(6 * MINUTE, 400), at(20 * MINUTE, 4990, 3));
  clock(HOUR);
  expect(app.asked()).toEqual([0, 20 * MINUTE]);
  return { app, ids: app.questions.read().map(({ id }) => id) };
}

it('returns the same questions until something changes, then tells listeners', async () => {
  const { app, ids } = await twoQuestions();
  const listener = vi.fn();
  const stop = app.questions.subscribe(listener);
  const before = app.questions.read();
  app.play(at(HOUR, 4995, 1));
  expect(app.questions.read()).toBe(before);
  expect(listener).not.toHaveBeenCalled();

  app.questions.decline(ids[0]);
  expect(listener).toHaveBeenCalledOnce();
  expect(app.asked()).toEqual([20 * MINUTE]);
  app.questions.decline(ids[0]); // already closed
  expect(listener).toHaveBeenCalledOnce();
  stop();
  app.questions.decline(ids[1]);
  expect(listener).toHaveBeenCalledOnce();
});

it('tells listeners when a question becomes due, although nothing was stored', async () => {
  const app = await launch();
  const listener = vi.fn();
  const stop = app.questions.subscribe(listener);
  app.play(...ARRIVE, PARK);
  const empty = app.questions.read();
  listener.mockClear();
  vi.advanceTimersByTime(3 * MINUTE * 1000 - 1);
  expect(listener).not.toHaveBeenCalled();
  expect(app.questions.read()).toBe(empty);
  vi.advanceTimersByTime(1);
  expect(listener).toHaveBeenCalledOnce();
  expect(app.asked()).toEqual([0]);
  stop();

  // A screen that opens during the stop waits too, and stops waiting when it closes.
  clock(MINUTE);
  const next = await launch();
  const other = vi.fn();
  const stopOther = next.questions.subscribe(other);
  stopOther();
  next.questions.subscribe(listener);
  vi.advanceTimersByTime(2 * MINUTE * 1000);
  expect(listener).toHaveBeenCalledTimes(2);
  expect(other).not.toHaveBeenCalled();
});

it('shows a due question after the phone was asleep, when no timer ran', async () => {
  const app = await launch();
  app.questions.subscribe(() => {});
  app.play(...ARRIVE, PARK);
  expect(app.asked()).toEqual([]);
  clock(HOUR); // the clock moves on, but timers stand still
  expect(app.asked()).toEqual([0]);
});

it('saves a fill-up with the time of the stop, and closes only that question', async () => {
  const { app, ids } = await twoQuestions();
  const fillUp = { time: STOP, litres: 20.5, full: true };
  expect(app.questions.addFillUp(ids[0], fillUp)).toBeNull();
  expect(app.asked()).toEqual([20 * MINUTE]);
  // It is a fill-up like any other.
  const [saved] = app.readHistory()!.fillUps;
  expect(saved).toEqual({ id: saved.id, ...fillUp });
  expect(app.fillUps.change(saved.id, { ...fillUp, litres: 21 })).toBeNull();
  app.fillUps.remove(saved.id);

  // The driver may change the time in the form. The question closes all the same.
  const moved = { time: STOP - HOUR * 1000, litres: 10, full: false };
  expect(app.questions.addFillUp(ids[1], moved)).toBeNull();
  expect(app.asked()).toEqual([]);
  expect(app.readHistory()?.fillUps).toMatchObject([moved]);
  expect((await launch()).asked()).toEqual([]);
});

it('keeps the question when storage refuses the fill-up', async () => {
  const { app, ids } = await twoQuestions();
  const fillUp = { time: STOP, litres: 90, full: true };
  expect(app.questions.addFillUp(ids[0], fillUp)).toBe('moreThanTank');
  expect(app.questions.addFillUp(ids[0], { ...fillUp, litres: 0 })).toBe('invalidLitres');
  expect(app.asked()).toEqual([0, 20 * MINUTE]);
  expect(app.readHistory()?.fillUps).toEqual([]);
});

it('does nothing for a second answer', async () => {
  const { app, ids } = await twoQuestions();
  const fillUp = { time: STOP, litres: 20, full: true };
  app.questions.addFillUp(ids[0], fillUp);
  expect(app.questions.addFillUp(ids[0], fillUp)).toBe('questionClosed');
  app.questions.decline(ids[1]);
  expect(app.questions.addFillUp(ids[1], fillUp)).toBe('questionClosed');
  expect(app.readHistory()?.fillUps).toHaveLength(1);
});

it('asks again at the next stop after "Almadım", but not during the same one', async () => {
  const app = await launch();
  app.play(...ARRIVE, PARK);
  clock(4 * MINUTE);
  app.questions.decline(app.questions.read()[0].id);
  app.play(at(5 * MINUTE, 20, 1));
  clock(10 * MINUTE);
  expect(app.asked()).toEqual([]);
  app.play(at(11 * MINUTE, 400), at(12 * MINUTE, 10, 3));
  clock(15 * MINUTE);
  expect(app.asked()).toEqual([12 * MINUTE]);
});

it.each([
  ['30 minutes before', -30 * MINUTE, []],
  ['30 minutes after', 30 * MINUTE, []],
  ['more than 30 minutes before', -30 * MINUTE - 0.001, [0]],
  ['more than 30 minutes after', 30 * MINUTE + 0.001, [0]],
])('closes a question when a fill-up is typed by hand for %s the stop', async (_, time, asked) => {
  const app = await launch();
  app.play(...ARRIVE, PARK);
  clock(HOUR);
  expect(app.asked()).toEqual([0]);
  const listener = vi.fn();
  app.questions.subscribe(listener);
  expect(app.fillUps.add({ time: STOP + time * 1000, litres: 20, full: true })).toBeNull();
  expect(app.asked()).toEqual(asked);
  expect(listener).toHaveBeenCalledTimes(1 - asked.length);
  expect((await launch()).asked()).toEqual(asked);
});

it('closes no other question with a fill-up that answers one', async () => {
  const { app, ids } = await twoQuestions();
  app.questions.addFillUp(ids[0], { time: STOP, litres: 20, full: true });
  expect(app.asked()).toEqual([20 * MINUTE]);
  // Nor when the storage changes later, or the driver corrects the answer.
  const [answer] = app.readHistory()!.fillUps;
  app.fillUps.change(answer.id, { time: STOP + 10 * MINUTE * 1000, litres: 21, full: true });
  expect(app.asked()).toEqual([20 * MINUTE]);

  // Nor does it prevent the next question.
  app.questions.decline(ids[1]);
  app.play(at(HOUR, 4000), at(HOUR + 60, 4990, 3));
  clock(HOUR + 5 * MINUTE);
  app.questions.addFillUp(app.questions.read()[0].id, { time: Date.now(), litres: 5, full: false });
  app.play(at(HOUR + 10 * MINUTE, 4000), at(HOUR + 20 * MINUTE, 10, 3));
  clock(HOUR + 23 * MINUTE);
  expect(app.asked()).toEqual([HOUR + 20 * MINUTE]);
});

/** Makes closing a question fail, as on a full disk, until the returned function is called. */
function breakClosing() {
  sqlite.exec(`CREATE TRIGGER broken BEFORE DELETE ON station_question
               BEGIN SELECT RAISE(ABORT, 'broken'); END`);
  return () => sqlite.exec('DROP TRIGGER broken');
}

it('saves an answer and closes its question together, or neither', async () => {
  const { app, ids } = await twoQuestions();
  const fillUp = { time: STOP, litres: 20, full: true };
  const repair = breakClosing();
  expect(() => app.questions.addFillUp(ids[0], fillUp)).toThrow('broken');
  expect(app.readHistory()?.fillUps).toEqual([]);
  expect(app.asked()).toEqual([0, 20 * MINUTE]);
  repair();
  expect(app.questions.addFillUp(ids[0], fillUp)).toBeNull();
  expect(app.readHistory()?.fillUps).toHaveLength(1);
  expect(app.asked()).toEqual([20 * MINUTE]);
});

it.each([
  ['30 minutes before', -30 * MINUTE, []],
  ['30 minutes after', 30 * MINUTE, []],
  ['more than 30 minutes before', -30 * MINUTE - 0.001, [0]],
  ['more than 30 minutes after', 30 * MINUTE + 0.001, [0]],
])('asks nothing when a fill-up was already typed for %s the stop', async (_, time, asked) => {
  const app = await launch();
  clock(HOUR); // the points of the stop are delivered after the fill-up was typed
  app.fillUps.add({ time: STOP + time * 1000, litres: 20, full: true });
  app.play(...ARRIVE, PARK);
  expect(app.asked()).toEqual(asked);
  // The stop is remembered, so it is not asked about later either.
  app.fillUps.remove(app.readHistory()!.fillUps[0].id);
  app.play(at(HOUR, 20, 1));
  clock(2 * HOUR);
  expect(app.asked()).toEqual(asked);
  app.play(at(2 * HOUR, 400), at(2 * HOUR + 60, 10, 3));
  clock(3 * HOUR);
  expect(app.asked()).toEqual([...asked, 2 * HOUR + 60]);
});

it('closes a question that is not due yet, and does not ask about that stop again', async () => {
  const app = await launch();
  app.play(...ARRIVE, PARK);
  clock(MINUTE);
  app.fillUps.add({ time: Date.now(), litres: 20, full: true });
  app.play(at(2 * MINUTE, 20, 1));
  clock(10 * MINUTE);
  expect(app.asked()).toEqual([]);
});

it('saves a typed fill-up also when closing the question fails, and closes it later', async () => {
  const { app } = await twoQuestions();
  const repair = breakClosing();
  expect(app.fillUps.add({ time: STOP, litres: 20, full: true })).toBeNull();
  expect(app.readHistory()?.fillUps).toHaveLength(1);
  expect(log).toHaveBeenCalledOnce();
  log.mockClear();
  repair();
  app.odometerReadings.add({ time: Date.now(), km: 1000 });
  expect(app.asked()).toEqual([]);
});

it('closes the questions of a trip marked "Başka araç", also when the stop ended it', async () => {
  const app = await launch();
  app.play(...ARRIVE, PARK);
  clock(2 * MINUTE);
  app.recorder.motion(false, at(2 * MINUTE, 10, 0)); // the question is not due yet
  // The next trip starts there and leads to another question.
  app.recorder.motion(true, at(10 * MINUTE, 10));
  app.play(at(10 * MINUTE + 10, 400), at(10 * MINUTE + 60, 2000), at(15 * MINUTE, 4990, 3));
  clock(20 * MINUTE);
  app.recorder.motion(false, at(20 * MINUTE, 4990, 0));
  expect(app.asked()).toEqual([0, 15 * MINUTE]);

  const [first, second] = app.readHistory()!.trips;
  expect(first.endedAt).toBeLessThan(STOP);
  app.setNotMyCar(first.id!, true);
  expect(app.asked()).toEqual([15 * MINUTE]);
  app.setNotMyCar(first.id!, false);
  expect(app.asked()).toEqual([15 * MINUTE]);
  app.setNotMyCar(second.id!, true);
  expect(app.asked()).toEqual([]);
});

it('closes a question that is not due yet when its trip is marked "Başka araç"', async () => {
  const app = await launch();
  app.play(...ARRIVE, PARK);
  clock(MINUTE);
  app.recorder.motion(false, at(MINUTE, 10, 0));
  app.setNotMyCar(app.readHistory()!.trips[0].id!, true);
  clock(5 * MINUTE);
  expect(app.asked()).toEqual([]);
});

it('keeps the question of a trip that was not kept when another trip is marked', async () => {
  const app = await launch();
  app.play(...ARRIVE.slice(-3), PARK); // under 500 m
  clock(5 * MINUTE);
  app.recorder.motion(false, at(5 * MINUTE, 10, 0));
  app.recorder.motion(true, at(10 * MINUTE, 10));
  app.play(at(10 * MINUTE + 30, 500), at(11 * MINUTE, 1100), at(11 * MINUTE + 30, 1700));
  app.recorder.motion(false, at(12 * MINUTE, 1700, 0));
  app.setNotMyCar(app.readHistory()!.trips[0].id!, true);
  expect(app.asked()).toEqual([0]);
});

/** Questions on the phone, also those that no screen shows: no history of stops may remain. */
const kept = () => sqlite.prepare('SELECT id FROM station_question').all().length;

it('closes a question 7 days after the stop, also while the app is open', async () => {
  const { app, ids } = await twoQuestions();
  const listener = vi.fn();
  app.questions.subscribe(listener);
  clock(WEEK - 0.001);
  expect(app.asked()).toEqual([0, 20 * MINUTE]);
  clock(WEEK);
  const left = app.questions.read();
  expect(app.asked()).toEqual([20 * MINUTE]);
  expect(app.questions.read()).toBe(left);
  // Screens read while they draw, so reading must not announce a change.
  expect(listener).not.toHaveBeenCalled();
  expect(kept()).toBe(1);
  expect(app.questions.addFillUp(ids[0], { time: STOP, litres: 20, full: true })).toBe(
    'questionClosed',
  );
  expect(app.readHistory()?.fillUps).toEqual([]);
});

it('tells listeners when a question closes after 7 days, although nothing was stored', async () => {
  const app = await launch();
  app.play(...ARRIVE, PARK);
  clock(HOUR);
  const listener = vi.fn();
  app.questions.subscribe(listener);
  expect(app.asked()).toEqual([0]);
  vi.advanceTimersByTime((WEEK - HOUR) * 1000 - 1);
  expect(listener).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(listener).toHaveBeenCalledOnce();
  expect(app.asked()).toEqual([]);
});

it.each([
  ['at launch', () => launch({ moving: false })],
  ['when a point arrives', (app: Awaited<ReturnType<typeof launch>>) => app.play(at(WEEK, 9000))],
])('deletes a question after 7 days %s, when nobody opens the card', async (_, event) => {
  const app = await launch();
  app.play(...ARRIVE, PARK);
  clock(WEEK - 0.001);
  await launch();
  expect(kept()).toBe(1);
  clock(WEEK);
  await event(app);
  expect(kept()).toBe(0);
});

it('never asks about a stop whose points arrive after 7 days', async () => {
  const app = await launch();
  clock(WEEK);
  app.play(...ARRIVE, PARK);
  expect(app.asked()).toEqual([]);
  expect(kept()).toBe(0);
});

it('hides an old question, and still opens, when deleting it fails', async () => {
  (await launch()).play(...ARRIVE, PARK);
  clock(WEEK);
  const repair = breakClosing();
  const app = await launch();
  expect(app.asked()).toEqual([]);
  expect(log).toHaveBeenCalled();
  log.mockClear();
  repair();
  await launch();
  expect(kept()).toBe(0);
});

it('asks about a new stop after the clock was corrected backwards, but not again about the old one', async () => {
  const app = await launch();
  app.play(...ARRIVE, PARK);
  app.recorder.motion(false, at(5 * MINUTE, 10, 0));
  const back = -24 * HOUR;
  clock(back);
  app.recorder.motion(true, at(back, 10));
  app.play(at(back + 10, 20, 1)); // still at the station
  expect(kept()).toBe(1);
  app.play(...[200, 400, 600].map((metres, i) => at(back + 20 + i * 10, metres)));
  app.play(at(back + 5 * MINUTE, 4990, 3));
  clock(back + 10 * MINUTE);
  expect(app.asked()).toEqual([back + 5 * MINUTE]);
  expect(kept()).toBe(2);
});

it('asks once about each stop when the clock is corrected backwards during a trip', async () => {
  const app = await launch();
  app.play(...ARRIVE, PARK);
  const back = -24 * HOUR;
  clock(back);
  app.play(...[200, 400, 600].map((metres, i) => at(back + i * 10, metres)));
  app.play(...[0, 20, 40].map((s) => at(back + 5 * MINUTE + s, 4990 + s / 10, 3)));
  clock(back + 10 * MINUTE);
  expect(app.asked()).toEqual([back + 5 * MINUTE]);
  expect(kept()).toBe(2);
});

it('starts and keeps recording when the questions cannot be read at launch', async () => {
  await launch();
  sqlite.exec('DROP TABLE station_question');
  const app = await launch();
  app.play(...ARRIVE);
  expect(app.tripStore.openPoints()).toHaveLength(ARRIVE.length);
  expect(log).toHaveBeenCalled();
  log.mockClear();
});

describe('with two cars', () => {
  /** Car 1 is on screen. `next` is the car of the next drive, if the driver has said so. */
  async function twoCars(next: number | null) {
    const app = await launch();
    app.addCar({ ...CAR, name: 'Duster' }, null);
    app.selectCar(1);
    app.chooseNext(next);
    return app;
  }
  const carOf = (app: Awaited<ReturnType<typeof launch>>) => {
    const [question] = app.notifier.schedule.mock.calls[0];
    return app.questions.find(question.id)?.carId;
  };

  it('asks about the car that is driven, not the one on screen', async () => {
    const app = await twoCars(2);
    app.play(...ARRIVE, PARK);
    clock(3 * MINUTE);
    expect(app.scheduled()).toEqual([[0, 3 * MINUTE]]);
    expect(app.asked()).toEqual([]); // no card with the other car
    const { id } = app.notifier.schedule.mock.calls[0][0];
    expect(app.questions.find(id)).toMatchObject({ id, carId: 2 }); // for a tapped notification

    // The fuel would go to the car on screen.
    const fillUp = { time: STOP, litres: 20, full: true };
    expect(app.questions.addFillUp(id, fillUp)).toBe('questionClosed');
    const listener = vi.fn();
    app.questions.subscribe(listener);
    app.selectCar(2);
    expect(listener).toHaveBeenCalled();
    expect(app.asked()).toEqual([0]);
    expect(app.questions.addFillUp(id, fillUp)).toBeNull();
    expect(app.readHistory()?.fillUps).toMatchObject([fillUp]);
    expect(app.loadHistory(1)?.fillUps).toEqual([]);
  });

  it('closes a question only for a fill-up typed for the same car', async () => {
    const app = await twoCars(2);
    app.play(...ARRIVE, PARK);
    clock(3 * MINUTE);
    app.fillUps.add({ time: STOP, litres: 20, full: true });
    expect(carOf(app)).toBe(2);
    app.selectCar(2);
    app.fillUps.add({ time: STOP, litres: 20, full: true });
    expect(app.asked()).toEqual([]);
    expect(await app.cancelled()).toEqual([0]);
  });

  it('asks when the car is not known yet, and gives the question to the car of the trip', async () => {
    const app = await twoCars(null);
    app.play(...ARRIVE, PARK);
    clock(5 * MINUTE);
    expect(app.scheduled()).toEqual([[0, 3 * MINUTE]]);
    for (const id of [2, 1]) {
      app.selectCar(id);
      expect(app.asked()).toEqual([0]);
    }
    app.recorder.motion(false, at(5 * MINUTE, 10, 0));
    expect(carOf(app)).toBe(0); // until the driver says which it was
    app.assignTrip(app.pending()[0].id, 2);
    app.selectCar(1);
    expect(app.asked()).toEqual([]);
    app.selectCar(2);
    expect(app.asked()).toEqual([0]);
  });

  it('gives the question to the car whose sound system connects during the drive', async () => {
    const app = await twoCars(null);
    app.play(...ARRIVE, PARK);
    expect(carOf(app)).toBe(0);
    app.resolvePendingDrive(2);
    expect(carOf(app)).toBe(2);
  });

  it('closes the question of a trip that is deleted, as it was in no car of the driver', async () => {
    const app = await twoCars(null);
    app.play(...ARRIVE, PARK);
    app.recorder.motion(false, at(5 * MINUTE, 10, 0));
    app.deleteUnknownTrip(app.pending()[0].id);
    expect(carOf(app)).toBeUndefined();
    expect(app.pending()).toHaveLength(0);
  });

  it('deletes a question after 7 days also while the other car is on screen', async () => {
    const app = await twoCars(2);
    app.play(...ARRIVE, PARK);
    clock(WEEK);
    app.questions.read();
    expect(kept()).toBe(0);
  });

  it('hides the question of a removed car', async () => {
    const app = await twoCars(2);
    app.play(...ARRIVE, PARK);
    app.recorder.motion(false, at(5 * MINUTE, 10, 0));
    app.removeCar(2);
    expect(carOf(app)).toBeUndefined();
  });
});
