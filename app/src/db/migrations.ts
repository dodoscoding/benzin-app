import type { SQLiteDatabase } from 'expo-sqlite';

/** The entries that every phone with the car has, and the columns that another phone must hear of. */
const SHARED = {
  trip: 'carId, notMyCar',
  fill_up: 'time, litres, full',
  odometer_reading: 'time, km',
  level_reading: 'time, level',
};
const NOW = "CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER)";
const NEW_UID = 'lower(hex(randomblob(16)))';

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
  // A car and its entries keep one name (uid) on every phone, while `id` counts on this phone only.
  // Triggers give the names and note changes and deletions, so that no code that saves can forget to.
  `ALTER TABLE car ADD COLUMN uid TEXT;
   UPDATE car SET uid = ${NEW_UID};
   CREATE UNIQUE INDEX car_uid ON car(uid);
   CREATE TRIGGER name_car AFTER INSERT ON car WHEN NEW.uid IS NULL
     BEGIN UPDATE car SET uid = ${NEW_UID} WHERE id = NEW.id; END;
   CREATE TABLE removed_entry (
     carId INTEGER NOT NULL,
     uid TEXT NOT NULL,
     PRIMARY KEY (carId, uid)
   );
   ${Object.entries(SHARED)
     .map(
       ([table, columns]) => `
   ALTER TABLE ${table} ADD COLUMN uid TEXT;
   ALTER TABLE ${table} ADD COLUMN changedAt INTEGER NOT NULL DEFAULT 0;
   UPDATE ${table} SET uid = ${NEW_UID};
   CREATE UNIQUE INDEX ${table}_uid ON ${table}(uid);
   CREATE TRIGGER name_${table} AFTER INSERT ON ${table} WHEN NEW.uid IS NULL
     BEGIN UPDATE ${table} SET uid = ${NEW_UID}, changedAt = ${NOW} WHERE id = NEW.id; END;
   CREATE TRIGGER change_${table} AFTER UPDATE OF ${columns} ON ${table}
     WHEN NEW.changedAt = OLD.changedAt
     BEGIN UPDATE ${table} SET changedAt = ${NOW} WHERE id = NEW.id; END;
   CREATE TRIGGER remove_${table} AFTER DELETE ON ${table} WHEN OLD.uid IS NOT NULL
     BEGIN INSERT OR IGNORE INTO removed_entry VALUES (OLD.carId, OLD.uid); END;`,
     )
     .join('')}
   -- A trip that is given to another car is gone from this one.
   CREATE TRIGGER move_trip AFTER UPDATE OF carId ON trip WHEN NEW.carId <> OLD.carId
     BEGIN
       INSERT OR IGNORE INTO removed_entry SELECT OLD.carId, OLD.uid WHERE OLD.carId <> 0;
       DELETE FROM removed_entry WHERE carId = NEW.carId AND uid = NEW.uid;
     END;
   -- iOS names a Bluetooth sound system by its address and the kind of connection, such as
   -- "00:12:6F:15:41:33-tsco". Only the address is the same for every kind (soundSystem.ts).
   UPDATE OR REPLACE paired_route SET uid = upper(substr(uid, 1, 17))
     WHERE uid GLOB '[0-9A-Fa-f][0-9A-Fa-f]:[0-9A-Fa-f][0-9A-Fa-f]:[0-9A-Fa-f][0-9A-Fa-f]:[0-9A-Fa-f][0-9A-Fa-f]:[0-9A-Fa-f][0-9A-Fa-f]:[0-9A-Fa-f][0-9A-Fa-f]-*';`,
  // Its car wasn't recognised, so it is a guess until the driver confirms or changes it.
  `ALTER TABLE trip ADD COLUMN guessed INTEGER NOT NULL DEFAULT 0;`,
  // Nothing is guessed any more: such a trip has no car (0) until the driver says which one it was.
  `UPDATE trip SET carId = 0, guessed = 0 WHERE guessed = 1;`,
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
