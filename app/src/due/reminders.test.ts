/// <reference types="node" />
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { beforeEach, expect, it, vi } from 'vitest';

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
      task();
      sqlite.exec('COMMIT');
    },
  }),
}));

/** What iOS holds, by identifier. */
let waiting: Set<string>;
let shown: Set<string>;
let granted: boolean;
const schedule = vi.fn(async ({ identifier }: { identifier: string }) => void waiting.add(identifier));
vi.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DATE: 'date' },
  getPermissionsAsync: async () => ({ granted }),
  requestPermissionsAsync: async () => void (granted = true),
  getAllScheduledNotificationsAsync: async () => [...waiting].map((identifier) => ({ identifier })),
  getPresentedNotificationsAsync: async () =>
    [...shown].map((identifier) => ({ request: { identifier } })),
  cancelScheduledNotificationAsync: async (id: string) => void waiting.delete(id),
  dismissNotificationAsync: async (id: string) => void shown.delete(id),
  scheduleNotificationAsync: schedule,
}));
let onState: (state: string) => void;
vi.mock('react-native', () => ({
  AppState: { addEventListener: (_: string, listener: typeof onState) => (onState = listener) },
}));

const settled = () => new Promise((resolve) => setTimeout(resolve, 5));

async function launch() {
  vi.resetModules();
  const storage = await import('../db/history');
  const fleet = await import('../db/fleet');
  const changes = await import('../db/changes');
  const store = await import('./store');
  const due = await import('./reminders');
  due.startDueReminders();
  await settled();
  return { ...storage, ...fleet, ...changes, ...store, ...due };
}

const CAR = { name: 'C 200', bodyType: 'sedan', tankLitres: 50, averageConsumption: 7 } as const;
const DUE = { carId: 1, kind: 'sigorta', day: '2027-03-31', daysBefore: 15 } as const;
const ids = (day: string) => [15, 1, 0, -1, -7].map((n) => `due-1-sigorta-${day}-${n}`);

beforeEach(() => {
  sqlite = new DatabaseSync(':memory:');
  waiting = new Set(['station-question-3']);
  shown = new Set();
  granted = true;
  schedule.mockClear();
  vi.useFakeTimers({ now: new Date(2027, 0, 1), toFake: ['Date'] });
});

it('schedules a saved date once, and leaves station questions alone', async () => {
  const app = await launch();
  app.saveCar(CAR);
  app.saveDueDate(DUE);
  await settled();
  expect([...waiting]).toEqual(['station-question-3', ...ids(DUE.day)]);
  app.changed(); // such as a recorded trip
  await settled();
  expect(schedule).toHaveBeenCalledTimes(5);
});

it('replaces the reminders when the date is renewed, also a shown one', async () => {
  const app = await launch();
  app.saveCar(CAR);
  app.saveDueDate(DUE);
  await settled();
  shown = new Set([ids(DUE.day)[0], 'station-question-2']);
  app.saveDueDate({ ...DUE, day: '2028-03-31' });
  await settled();
  expect([...waiting]).toEqual(['station-question-3', ...ids('2028-03-31')]);
  expect([...shown]).toEqual(['station-question-2']);
  app.deleteDueDate(1, 'sigorta');
  await settled();
  expect([...waiting]).toEqual(['station-question-3']);
});

it('stays quiet about a removed car and speaks again once it is back', async () => {
  const app = await launch();
  app.saveCar(CAR);
  app.saveDueDate(DUE);
  await settled();
  app.removeCar(1);
  await settled();
  expect([...waiting]).toEqual(['station-question-3']);
  app.restoreCar(1);
  await settled();
  expect(waiting.size).toBe(6);
});

it('schedules once notifications are allowed', async () => {
  granted = false;
  const app = await launch();
  app.saveCar(CAR);
  app.saveDueDate(DUE);
  await settled();
  expect(waiting.size).toBe(1);
  granted = true; // in iOS Settings
  onState('active');
  await settled();
  expect(waiting.size).toBe(6);
});

it('adds the dates to an existing phone without touching its records', async () => {
  let app = await launch();
  app.saveCar(CAR);
  app.fillUps.add({ time: Date.now() - 1000, litres: 30, full: true });
  // As the version before the dates left it.
  for (const { name } of sqlite.prepare("SELECT name FROM sqlite_master WHERE type='trigger'").all())
    sqlite.exec(`DROP TRIGGER ${name}`);
  sqlite.exec('DROP TABLE removed_entry; DROP INDEX car_uid; ALTER TABLE car DROP COLUMN uid');
  for (const table of ['trip', 'fill_up', 'odometer_reading', 'level_reading'])
    sqlite.exec(`DROP INDEX ${table}_uid; ALTER TABLE ${table} DROP COLUMN uid;
      ALTER TABLE ${table} DROP COLUMN changedAt`);
  sqlite.exec('DROP TABLE place; DROP TABLE due_date; ALTER TABLE trip DROP COLUMN guessed; ALTER TABLE trip DROP COLUMN missedKm; PRAGMA user_version = 5');
  const records = () =>
    ['car', 'fill_up', 'fleet'].map((t) =>
      sqlite
        .prepare(`SELECT * FROM ${t}`)
        .all()
        // Given by a later version.
        .map(({ uid: _uid, changedAt: _changedAt, ...row }) => row),
    );
  const before = records();
  app = await launch();
  expect(app.dueDates()).toEqual([]);
  expect(records()).toEqual(before);
  app.saveDueDate(DUE);
  expect(app.dueDates()).toEqual([DUE]);
});
