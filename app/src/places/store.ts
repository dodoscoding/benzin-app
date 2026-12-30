import { changed } from '../db/changes';
import { db } from '../db/database';
import type { Position } from '../tracking/trip';
import { endNames, type EndNames } from './names';
import { MAX_ACCURACY_M } from '../tracking/trip';
import type { OwnIcon } from './placeIcon';
import { placeTiles, recentStops, type Halt } from './tiles';
import {
  autoChanges,
  certainPlaces,
  isAt,
  type PlaceKind,
  type SavedPlace,
  type TripEnds,
} from './visits';

/** Older trips say little about where the driver goes now, so suggestions need no more than these. */
const LOOK_BACK_MS = 90 * 24 * 3_600_000;

/** Of every car: a place belongs to the driver. */
export function readTripEnds(since = 0): TripEnds[] {
  return db
    .getAllSync<{
      startedAt: number;
      endedAt: number;
      lat1: number;
      lon1: number;
      lat2: number;
      lon2: number;
    }>(
      `SELECT startedAt, endedAt, a.latitude AS lat1, a.longitude AS lon1,
              b.latitude AS lat2, b.longitude AS lon2
       FROM trip
       JOIN trip_point a ON a.tripId=trip.id AND a.time=startedAt
       JOIN trip_point b ON b.tripId=trip.id AND b.time=endedAt
       WHERE endedAt>? GROUP BY trip.id ORDER BY startedAt`,
      [since],
    )
    .map(({ startedAt, endedAt, lat1, lon1, lat2, lon2 }) => ({
      startedAt,
      endedAt,
      first: { latitude: lat1, longitude: lon1 },
      last: { latitude: lat2, longitude: lon2 },
    }));
}

export const savedPlaces = () =>
  db.getAllSync<SavedPlace>(
    'SELECT id, kind, name, icon, latitude, longitude, auto FROM place WHERE kind IS NOT NULL ORDER BY id',
  );

const RECENT_MS = 14 * 24 * 3_600_000;
/** Longer than a red light, as at a petrol station that is missing from the list. */
const HALT_MS = 100_000;

/** Where the car stood for a while during a trip. A phone that lies still reports no points. */
const readHalts = (since: number) =>
  db.getAllSync<Halt>(
    `SELECT time AS at, latitude, longitude FROM (
       SELECT time, latitude, longitude, accuracy,
              LEAD(time) OVER (PARTITION BY tripId ORDER BY time) - time AS stood
       FROM trip_point WHERE tripId IN (SELECT id FROM trip WHERE endedAt>?)
     ) WHERE stood>=? AND accuracy BETWEEN 0 AND ?`,
    [since, HALT_MS, MAX_ACCURACY_M],
  );

/** Everything the row of places shows, and where the driver parked last. */
export function readPlaces(now = Date.now()) {
  const ends = readTripEnds(now - LOOK_BACK_MS);
  const saved = savedPlaces();
  return {
    ...placeTiles(ends, { saved, refused: refusedPlaces() }, now),
    stops: recentStops(ends, saved, readHalts(now - RECENT_MS)),
  };
}

/** The trips with the names of the driver's own places at their ends. */
export function withPlaces<T extends { startedAt: number }>(trips: readonly T[]): (T & EndNames)[] {
  const saved = savedPlaces();
  const names = endNames(saved.length ? readTripEnds() : [], saved);
  return trips.map((trip) => ({ ...trip, ...names.get(trip.startedAt) }));
}

/** Places the driver doesn't want to name. */
export const refusedPlaces = () =>
  db.getAllSync<Position>('SELECT latitude, longitude FROM place WHERE kind IS NULL');

/**
 * There is one home, so naming another moves it. `replaces` is the place that is changed. Returns false
 * when a name is missing.
 */
export function savePlace(
  { latitude, longitude }: Position,
  kind: PlaceKind,
  name?: string,
  { replaces, icon }: { replaces?: number; icon?: OwnIcon } = {},
): boolean {
  const own = kind === 'other' ? name?.trim() : null;
  if (own === '' || own === undefined) return false;
  db.withTransactionSync(() => {
    if (replaces !== undefined) db.runSync('DELETE FROM place WHERE id=?', [replaces]);
    // It is wanted now. A refusal left behind would outlive the place, unseen.
    for (const { id, ...at } of db.getAllSync<Position & { id: number }>(
      'SELECT id, latitude, longitude FROM place WHERE kind IS NULL',
    ))
      if (isAt(at, { latitude, longitude })) db.runSync('DELETE FROM place WHERE id=?', [id]);
    if (kind === 'home') db.runSync("DELETE FROM place WHERE kind='home'");
    db.runSync('INSERT INTO place (kind, name, icon, latitude, longitude) VALUES (?, ?, ?, ?, ?)', [
      kind,
      own,
      (kind === 'other' && icon) || null,
      latitude,
      longitude,
    ]);
  });
  changed();
  return true;
}

/**
 * Saves home, work and school by itself where the trips leave no doubt. Call at launch and after a
 * trip was saved, never while a screen draws. A failure is only logged: nothing depends on it.
 */
export function detectPlaces(now = Date.now()): void {
  try {
    const { add, remove } = autoChanges(certainPlaces(readTripEnds(now - LOOK_BACK_MS), now), {
      saved: savedPlaces(),
      refused: refusedPlaces(),
    });
    if (!add.length) return;
    db.withTransactionSync(() => {
      remove.forEach((id) => db.runSync('DELETE FROM place WHERE id=?', [id]));
      add.forEach(({ kind, latitude, longitude }) =>
        db.runSync('INSERT INTO place (kind, latitude, longitude, auto) VALUES (?, ?, ?, 1)', [
          kind,
          latitude,
          longitude,
        ]),
      );
    });
    changed();
  } catch (error) {
    console.error('Places not detected', error);
  }
}

export function refusePlace({ latitude, longitude }: Position) {
  db.runSync('INSERT INTO place (latitude, longitude) VALUES (?, ?)', [latitude, longitude]);
  changed();
}

/** Kept as a refused place, or the app would find it again by itself. */
export function removePlace(id: number) {
  db.runSync('UPDATE place SET kind=NULL, name=NULL, icon=NULL, auto=0 WHERE id=?', [id]);
  changed();
}
