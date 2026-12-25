import { changed } from '../db/changes';
import { db } from '../db/database';
import type { DueDate, Kind, NamedDueDate } from './due';

/** Of every car, also the removed ones. */
export function dueDates(): DueDate[] {
  return db.getAllSync<DueDate>(
    'SELECT carId, kind, day, daysBefore FROM due_date ORDER BY carId, day',
  );
}

/** Of the cars in the garage, with their names. A removed car asks for nothing. */
export function activeDueDates(): NamedDueDate[] {
  return db.getAllSync<NamedDueDate>(
    `SELECT carId, kind, day, daysBefore, car.name AS carName
     FROM due_date JOIN car ON car.id = carId WHERE archived = 0 ORDER BY carId, day`,
  );
}

export function saveDueDate({ carId, kind, day, daysBefore }: DueDate): void {
  db.runSync('INSERT OR REPLACE INTO due_date (carId, kind, day, daysBefore) VALUES (?, ?, ?, ?)', [
    carId,
    kind,
    day,
    daysBefore,
  ]);
  changed();
}

export function deleteDueDate(carId: number, kind: Kind): void {
  db.runSync('DELETE FROM due_date WHERE carId = ? AND kind = ?', [carId, kind]);
  changed();
}
