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
  `ALTER TABLE car RENAME TO original_car;
    CREATE TABLE car (id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,bodyType TEXT NOT NULL,tankLitres REAL NOT NULL,averageConsumption REAL NOT NULL);
    INSERT INTO car SELECT * FROM original_car;
    DROP TABLE original_car;
    CREATE TABLE fleet (active INTEGER NOT NULL,riding INTEGER,nextCar INTEGER);
    INSERT INTO fleet VALUES(1,CASE WHEN EXISTS(SELECT 1 FROM trip_point WHERE tripId IS NULL) THEN 1 END,NULL);
    CREATE TABLE paired_route (uid TEXT PRIMARY KEY,name TEXT NOT NULL,carId INTEGER NOT NULL);
    ALTER TABLE trip ADD COLUMN carId INTEGER NOT NULL DEFAULT 1;
    ALTER TABLE fill_up ADD COLUMN carId INTEGER NOT NULL DEFAULT 1;
    ALTER TABLE odometer_reading ADD COLUMN carId INTEGER NOT NULL DEFAULT 1;
    ALTER TABLE level_reading ADD COLUMN carId INTEGER NOT NULL DEFAULT 1;
    ALTER TABLE station_question ADD COLUMN carId INTEGER NOT NULL DEFAULT 1;
    CREATE INDEX trips_by_vehicle ON trip(carId,startedAt);
    CREATE INDEX points_by_trip ON trip_point(tripId);
    CREATE INDEX fills_by_vehicle ON fill_up(carId,time);
    CREATE INDEX readings_by_vehicle ON odometer_reading(carId,time);
    CREATE INDEX levels_by_vehicle ON level_reading(carId,time);`,
  `ALTER TABLE car ADD COLUMN archived INTEGER NOT NULL DEFAULT 0;`,
  // The last valid day of a car's papers, as the driver's calendar says it: YYYY-MM-DD.
  `CREATE TABLE due_date (
     carId INTEGER NOT NULL,
     kind TEXT NOT NULL,
     day TEXT NOT NULL,
     daysBefore INTEGER NOT NULL,
     PRIMARY KEY (carId, kind)
   );`,
  // How much of the distance was driven before iOS woke the app. An estimate, 0 when nothing is missing.
  `ALTER TABLE trip ADD COLUMN missedKm REAL NOT NULL DEFAULT 0;`,
  // The driver's own places, such as home. Without a kind, the driver didn't want to name it.
  `CREATE TABLE place (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     kind TEXT,
     name TEXT,
     latitude REAL NOT NULL,
     longitude REAL NOT NULL
   );
   -- Finds where a trip began and ended without reading its whole route.
   DROP INDEX points_by_trip;
   CREATE INDEX points_by_trip ON trip_point(tripId, time);`,
  // Saved by the app itself, until the driver changes or confirms it.
  `ALTER TABLE place ADD COLUMN auto INTEGER NOT NULL DEFAULT 0;`,
  // The picture the driver chose for a place with a name of its own.
  `ALTER TABLE place ADD COLUMN icon TEXT;`,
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
