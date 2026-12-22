import { openDatabaseSync } from 'expo-sqlite';
import type { TripStore } from './recorder';
import type { Trip, TripPoint } from './trip';

export type SavedTrip = Trip & { id: number; widgetSentAt: number | null };

const db = openDatabaseSync('drive-test.db');

db.execSync(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS trip (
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
  );
`);

export const tripStore: TripStore = {
  addPoint(p) {
    db.runSync(
      `INSERT OR IGNORE INTO trip_point (id, time, latitude, longitude, accuracy, speed)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [p.id, p.time, p.latitude, p.longitude, p.accuracy, p.speed],
    );
  },
  openPoints() {
    return db.getAllSync<TripPoint>(
      `SELECT id, time, latitude, longitude, accuracy, speed
       FROM trip_point WHERE tripId IS NULL ORDER BY time`,
    );
  },
  closeOpenPoints(trip) {
    db.withTransactionSync(() => {
      if (!trip) {
        db.runSync('DELETE FROM trip_point WHERE tripId IS NULL');
        return;
      }
      const { lastInsertRowId } = db.runSync(
        `INSERT INTO trip (startedAt, endedAt, distanceKm, averageMovingKmh)
         VALUES (?, ?, ?, ?)`,
        [trip.startedAt, trip.endedAt, trip.distanceKm, trip.averageMovingKmh],
      );
      db.runSync('UPDATE trip_point SET tripId = ? WHERE tripId IS NULL', [lastInsertRowId]);
    });
  },
};

export function listTrips(): SavedTrip[] {
  return db.getAllSync<SavedTrip>('SELECT * FROM trip ORDER BY id DESC');
}

export function markWidgetSent(at: number): void {
  db.runSync('UPDATE trip SET widgetSentAt = ? WHERE id = (SELECT MAX(id) FROM trip)', [at]);
}
