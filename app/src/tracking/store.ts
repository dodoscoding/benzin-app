import { changed } from '../db/changes';
import { db } from '../db/database';
import type { TripStore } from './recorder';
import type { Trip, TripPoint } from './trip';

export type SavedTrip = Trip & { id: number; widgetSentAt: number | null };

/** During a trip, the history changes at most this often. */
const POINT_CHANGE_MS = 60_000;
let lastPointChange = -Infinity;

export const tripStore: TripStore = {
  addPoint(p) {
    db.runSync(
      `INSERT OR IGNORE INTO trip_point (id, time, latitude, longitude, accuracy, speed)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [p.id, p.time, p.latitude, p.longitude, p.accuracy, p.speed],
    );
    const now = Date.now();
    if (Math.abs(now - lastPointChange) < POINT_CHANGE_MS) return;
    lastPointChange = now;
    changed();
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
    changed();
  },
};

export function listTrips(): SavedTrip[] {
  return db.getAllSync<SavedTrip>('SELECT * FROM trip ORDER BY id DESC');
}

/** Notes when the latest finished trip first reached the widget. */
export function markWidgetSent(at: number): void {
  db.runSync(
    'UPDATE trip SET widgetSentAt = ? WHERE id = (SELECT MAX(id) FROM trip) AND widgetSentAt IS NULL',
    [at],
  );
}
