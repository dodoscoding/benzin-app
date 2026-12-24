import type { SQLiteDatabase } from 'expo-sqlite';

/**
 * Each step runs once on every phone, in order. Never change a step that has been released:
 * add a new one at the end.
 */
const STEPS = [
  // The drive test created these tables without counting steps, so they may already exist.
  `CREATE TABLE IF NOT EXISTS trip (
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
   );`,
  `ALTER TABLE trip ADD COLUMN notMyCar INTEGER NOT NULL DEFAULT 0;
   CREATE TABLE car (
     id INTEGER PRIMARY KEY CHECK (id = 1), -- one car
     name TEXT NOT NULL,
     bodyType TEXT NOT NULL,
     tankLitres REAL NOT NULL,
     averageConsumption REAL NOT NULL
   );
   CREATE TABLE fill_up (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     time INTEGER NOT NULL,
     litres REAL NOT NULL,
     full INTEGER NOT NULL
   );
   CREATE TABLE odometer_reading (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     time INTEGER NOT NULL,
     km INTEGER NOT NULL
   );
   CREATE TABLE level_reading (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     time INTEGER NOT NULL,
     level REAL NOT NULL
   );`,
  // Station questions. The places are those of the stations. A question is deleted when it closes, and
  // the latest stop when the car has left, so no history of stops is kept.
  `CREATE TABLE station_question (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     stoppedAt INTEGER NOT NULL,
     dueAt INTEGER NOT NULL,
     latitude REAL NOT NULL,
     longitude REAL NOT NULL
   );
   CREATE TABLE latest_stop (
     id INTEGER PRIMARY KEY CHECK (id = 1), -- only one is remembered
     stoppedAt INTEGER NOT NULL,
     latitude REAL NOT NULL,
     longitude REAL NOT NULL
   );
   -- Tells answers to station questions from fill-ups typed by hand, which also close questions.
   ALTER TABLE fill_up ADD COLUMN answersQuestion INTEGER NOT NULL DEFAULT 0;
   -- Has a row once the driver has said whether station questions may come as notifications.
   CREATE TABLE notification_offer (
     id INTEGER PRIMARY KEY CHECK (id = 1)
   );`,
];

export function migrate(db: SQLiteDatabase): void {
  const done = db.getFirstSync<{ user_version: number }>('PRAGMA user_version')?.user_version ?? 0;
  STEPS.slice(done).forEach((step, i) => {
    db.withTransactionSync(() => {
      db.execSync(step);
      db.execSync(`PRAGMA user_version = ${done + i + 1}`);
    });
  });
}
