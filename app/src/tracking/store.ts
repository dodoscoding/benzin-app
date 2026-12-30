import { beginDrive, drivenFrom } from '../db/fleet';
import { changed } from '../db/changes';
import { db } from '../db/database';
import type { TripStore } from './recorder';
import {
  MAX_ACCURACY_M,
  type Position,
  type RoutePoint,
  type Trip,
  type TripPoint,
} from './trip';

export type SavedTrip = Trip & { id: number; widgetSentAt: number | null };

/** During a trip, the history changes at most this often. */
const POINT_CHANGE_MS = 60_000;
let lastPointChange = -Infinity;

/** A car that isn't recognised is taken to be the one on the main screen. 0 without any. */
function drivenCar(): number {
  return db.getFirstSync<{ carId: number }>(
    `SELECT CASE WHEN riding=0
       THEN COALESCE((SELECT id FROM car WHERE id=active AND archived=0),0)
       ELSE COALESCE(riding,active) END AS carId FROM fleet`,
  )!.carId;
}

/** When the trip in progress began, or null without one. */
export const openSince = (): number | null =>
  db.getFirstSync<{ time: number | null }>(
    'SELECT MIN(time) AS time FROM trip_point WHERE tripId IS NULL',
  )?.time ?? null;

export const tripStore = {
  parked(): Position | null {
    const first = db.getFirstSync<Position & { time: number }>(
      `SELECT time, latitude, longitude FROM trip_point
       WHERE tripId IS NULL ORDER BY time LIMIT 1`,
    );
    return first && drivenFrom(drivenCar(), first);
  },
  addPoint(p) {
    const insert = () =>
      db.runSync(
        `INSERT OR IGNORE INTO trip_point (id, time, latitude, longitude, accuracy, speed)
       VALUES (?, ?, ?, ?, ?, ?)`,
        [p.id, p.time, p.latitude, p.longitude, p.accuracy, p.speed],
      );
    if (db.getFirstSync('SELECT 1 FROM fleet WHERE riding IS NULL')) {
      db.withTransactionSync(() => {
        beginDrive();
        insert();
      });
    } else insert();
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
        db.runSync('UPDATE fleet SET riding=NULL');
        db.runSync('DELETE FROM trip_point WHERE tripId IS NULL');
        return;
      }
      const { lastInsertRowId } = db.runSync(
        `INSERT INTO trip (carId, startedAt, endedAt, distanceKm, averageMovingKmh, missedKm, guessed)
         VALUES (?, ?, ?, ?, ?, ?, (SELECT COALESCE(riding=0, 0) FROM fleet))`,
        [
          drivenCar(),
          trip.startedAt,
          trip.endedAt,
          trip.distanceKm,
          trip.averageMovingKmh,
          trip.missedKm ?? 0,
        ],
      );
      db.runSync('UPDATE fleet SET riding=NULL,nextCar=NULL');
      db.runSync('UPDATE trip_point SET tripId = ? WHERE tripId IS NULL', [lastInsertRowId]);
      // A stop at a station belongs to the same car.
      db.runSync(
        `UPDATE station_question SET carId=(SELECT carId FROM trip WHERE id=?)
         WHERE carId=0 AND stoppedAt IN (SELECT time FROM trip_point WHERE tripId=?)`,
        [lastInsertRowId, lastInsertRowId],
      );
    });
    changed();
  },
} satisfies TripStore;

/** The accurate points of a trip, without the walk to and from the car. */
export function readRoute(trip: { id: number | null; startedAt: number; endedAt: number }) {
  return db.getAllSync<RoutePoint>(
    `SELECT latitude, longitude, speed, time FROM trip_point
     WHERE tripId IS ? AND accuracy BETWEEN 0 AND ? AND time BETWEEN ? AND ? ORDER BY time`,
    [trip.id, MAX_ACCURACY_M, trip.startedAt, trip.endedAt],
  );
}

export function listTrips(): SavedTrip[] {
  return db.getAllSync<SavedTrip>(
    'SELECT * FROM trip WHERE carId=(SELECT active FROM fleet) ORDER BY id DESC',
  );
}

/** Notes when the latest finished trip first reached the widget. */
export function markWidgetSent(at: number): void {
  db.runSync(
    'UPDATE trip SET widgetSentAt = ? WHERE id = (SELECT MAX(id) FROM trip) AND widgetSentAt IS NULL',
    [at],
  );
}
