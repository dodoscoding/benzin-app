import { db } from './database';
import { changed } from './changes';
import {
  distanceKm,
  MAX_ACCURACY_M,
  type Position,
  summariseTrip,
  type TripPoint,
} from '../tracking/trip';
import { onlyPaired } from '../tracking/onlyPaired';
import type { BodyType } from './rules';

export function fleet() {
  return (
    db.getFirstSync<{ active: number; riding: number | null; nextCar: number | null }>(
      'SELECT active,riding,nextCar FROM fleet',
    ) ?? { active: 1, riding: null, nextCar: null }
  );
}
export function cars() {
  return db.getAllSync<{ id: number; name: string }>(
    'SELECT id,name FROM car WHERE archived=0 ORDER BY id',
  );
}
/** Which drawing stands for a car without a photo. */
export const bodyTypeOf = (id: number) =>
  db.getFirstSync<{ bodyType: BodyType }>('SELECT bodyType FROM car WHERE id=?', [id])?.bodyType ??
  'sedan';
export function selectCar(id: number) {
  db.runSync(
    'UPDATE fleet SET active=? WHERE EXISTS(SELECT 1 FROM car WHERE id=? AND archived=0)',
    [id, id],
  );
  changed();
}
export function chooseNext(id: number | null) {
  if (id !== null && !cars().some((c) => c.id === id)) return;
  db.runSync('UPDATE fleet SET nextCar=? WHERE riding IS NULL', [id]);
  changed();
}
export type Route = { uid: string; name: string };
let routeReader: () => Route | null = () => null;
export function setRouteReader(reader: () => Route | null) {
  routeReader = reader;
}
export function audioRoute() {
  try {
    return routeReader() ?? null;
  } catch {
    return null;
  }
}
export function bindings() {
  return db.getAllSync<{ carId: number; uid: string; name: string }>('SELECT * FROM paired_route');
}
export function pairRoute(carId: number, route: Route) {
  if (!route.uid || !cars().some((c) => c.id === carId)) return;
  db.runSync('INSERT OR REPLACE INTO paired_route(carId,uid,name) VALUES(?,?,?)', [
    carId,
    route.uid,
    route.name,
  ]);
  changed();
}
export function unpair(uid: string) {
  db.runSync('DELETE FROM paired_route WHERE uid=?', [uid]);
  changed();
}
// 0 is a car that isn't recognised: the drive stays without one until the driver says which it was,
// unless a paired one connects first. Set the owner once per drive, including across a relaunch.
export function beginDrive() {
  const state = fleet();
  if (state.riding !== null) return;
  const all = cars();
  // The only car needs no recognising, unless the driver wants nothing else recorded.
  const sure = all.length <= 1 && !onlyPaired();
  const uid = sure ? undefined : audioRoute()?.uid;
  const owner =
    state.nextCar ??
    (sure ? state.active : (bindings().find((b) => b.uid === uid)?.carId ?? 0));
  db.runSync('UPDATE fleet SET riding=?', [owner]);
}
/** Whether the drive in progress is none that the driver wants kept. Another car may still connect. */
export const unwantedDrive = () => fleet().riding === 0 && onlyPaired();
/** Trips whose car the driver has yet to say. They count for none. */
export function pending() {
  return db.getAllSync<{ id: number; startedAt: number; distanceKm: number }>(
    'SELECT id,startedAt,distanceKm FROM trip WHERE carId=0 ORDER BY startedAt DESC',
  );
}
/** The car a trip counts for, 0 while that isn't known. */
export const carOfTrip = (trip: number) =>
  db.getFirstSync<{ carId: number }>('SELECT carId FROM trip WHERE id=?', [trip])?.carId;
/** The trip saved last, as long as its car isn't known. */
export function lastUnknown() {
  const last = db.getFirstSync<{ id: number | null }>('SELECT MAX(id) AS id FROM trip')?.id;
  return pending().find(({ id }) => id === last);
}
/** Where this car's last trip before then ended, whatever was driven since. */
export function parkedAt(carId: number, before: number): Position | null {
  return db.getFirstSync<Position>(
    `SELECT latitude, longitude FROM trip_point
     JOIN (SELECT id, endedAt FROM trip WHERE carId=? AND notMyCar=0 AND endedAt<=?
           ORDER BY endedAt DESC LIMIT 1) AS last ON tripId=last.id AND time=last.endedAt
     WHERE accuracy BETWEEN 0 AND ? LIMIT 1`,
    [carId, before, MAX_ACCURACY_M],
  );
}

/**
 * Where a drive with this car that was first noticed at `first` came from: where the car was parked, or
 * the end of the last trip with any car when that is nearer. The phone was there, while this car can
 * have been moved without it. Null for a car without trips. While the car isn't known (0), only the phone tells.
 */
export function drivenFrom(carId: number, first: Position & { time: number }): Position | null {
  const parked = parkedAt(carId, first.time);
  if (!parked && carId !== 0) return null;
  const phone = db.getFirstSync<Position>(
    `SELECT latitude, longitude FROM trip_point
     JOIN (SELECT id FROM trip WHERE endedAt<=? AND EXISTS (SELECT 1 FROM trip_point WHERE tripId=trip.id)
           ORDER BY endedAt DESC LIMIT 1) AS last ON tripId=last.id
     WHERE accuracy BETWEEN 0 AND ? ORDER BY time DESC LIMIT 1`,
    [first.time, MAX_ACCURACY_M],
  );
  if (!parked) return phone;
  return phone && distanceKm(phone, first) < distanceKm(parked, first) ? phone : parked;
}

/** Another car stood somewhere else, so the start that was missed differs too. */
function measureMissedStart(trip: number, owner: number) {
  const points = db.getAllSync<TripPoint>(
    `SELECT id, time, latitude, longitude, accuracy, speed
     FROM trip_point WHERE tripId=? ORDER BY time`,
    [trip],
  );
  if (!points.length) return; // driven with another phone, which has measured it
  const missedKm = summariseTrip(points, drivenFrom(owner, points[0]))?.missedKm ?? 0;
  db.runSync('UPDATE trip SET distanceKm=distanceKm-missedKm+?, missedKm=? WHERE id=?', [
    missedKm,
    missedKm,
    trip,
  ]);
}

/** Gives a trip to a car. */
export function assignTrip(trip: number, owner: number) {
  if (!cars().some((c) => c.id === owner)) return;
  db.withTransactionSync(() => {
    measureMissedStart(trip, owner);
    db.runSync('UPDATE trip SET carId=?,notMyCar=0 WHERE id=?', [owner, trip]);
    db.runSync(
      'UPDATE station_question SET carId=? WHERE stoppedAt IN (SELECT time FROM trip_point WHERE tripId=?)',
      [owner, trip],
    );
  });
  changed();
}

/** Deletes a trip without a car, such as one on a bus. Permanent, so ask the driver first. */
export function deleteUnknownTrip(trip: number) {
  if (carOfTrip(trip) !== 0) return;
  // First not the driver's own, which also takes back what was asked about its stops at stations.
  db.runSync('UPDATE trip SET notMyCar=1 WHERE id=?', [trip]);
  changed();
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM trip_point WHERE tripId=?', [trip]);
    db.runSync('DELETE FROM trip WHERE id=?', [trip]);
  });
  changed();
}

// A route can settle after GPS has already recorded the first few points.
// Only claim an unassigned, newly started drive. Never move a saved or pinned trip.
export function resolvePendingDrive(id: number, now = Date.now()) {
  if (fleet().riding !== 0) return;
  const first = db.getFirstSync<{ time: number | null }>(
    'SELECT MIN(time) AS time FROM trip_point WHERE tripId IS NULL',
  )?.time;
  if (first == null || now < first || now - first > 120000) return;
  let claimed = 0;
  db.withTransactionSync(() => {
    claimed = db.runSync(
      'UPDATE fleet SET riding=? WHERE riding=0 AND nextCar IS NULL AND EXISTS (SELECT 1 FROM car WHERE id=? AND archived=0)',
      [id, id],
    ).changes;
    // A stop at a station right at the start belongs to the same car.
    if (claimed)
      db.runSync(
        'UPDATE station_question SET carId=? WHERE carId=0 AND stoppedAt IN (SELECT time FROM trip_point WHERE tripId IS NULL)',
        [id],
      );
  });
  if (claimed) changed();
}

export function removedCars() {
  return db.getAllSync<{ id: number; name: string }>(
    'SELECT id,name FROM car WHERE archived=1 ORDER BY id',
  );
}

export function removeCar(id: number) {
  if (!cars().some((c) => c.id === id) || fleet().riding === id) return false;
  db.withTransactionSync(() => {
    db.runSync('UPDATE car SET archived=1 WHERE id=?', [id]);
    db.runSync('DELETE FROM paired_route WHERE carId=?', [id]);
    db.runSync('UPDATE fleet SET nextCar=NULL WHERE nextCar=?', [id]);
    // Reserve a fresh ID for setup when the garage is empty. Never reuse a history.
    db.runSync(
      `UPDATE fleet SET active=COALESCE(
      (SELECT MIN(id) FROM car WHERE archived=0),
      (SELECT MAX(id)+1 FROM car)) WHERE active=?`,
      [id],
    );
  });
  changed();
  return true;
}

export function restoreCar(id: number) {
  if (!removedCars().some((c) => c.id === id)) return;
  db.withTransactionSync(() => {
    db.runSync('UPDATE car SET archived=0 WHERE id=?', [id]);
    db.runSync('UPDATE fleet SET active=?', [id]);
  });
  changed();
}
