import storage from 'expo-sqlite/kv-store';
import { changed } from '../db/changes';
import { db } from '../db/database';
import {
  carProblem,
  fillUpProblem,
  levelProblem,
  odometerProblem,
  type SavedCar,
} from '../db/rules';
import { readFinish } from '../garage/garage';
import { selectedKey } from '../garage/garageStore';
import { isBluetoothAddress } from '../tracking/soundSystem';
import {
  CAR_FILE_VERSION,
  type CarFile,
  type SharedFillUp,
  type SharedLevel,
  type SharedOdometer,
  type SharedTrip,
} from './carFile';

/** One purchase that two people typed in, each on their own phone. */
const SAME_PURCHASE_MS = 30 * 60_000;

/** What another phone needs to go on with this car, or null when there is no such car. */
export function carFile(carId: number): CarFile | null {
  const car = db.getFirstSync<SavedCar & { uid: string }>(
    'SELECT uid, name, bodyType, tankLitres, averageConsumption FROM car WHERE id=? AND archived=0',
    [carId],
  );
  if (!car) return null;
  const { uid, ...values } = car;
  // Every column is named, so that one added later can't leak into a file.
  const rows = <T>(columns: string, table: string, order = 'time') =>
    db.getAllSync<T>(
      `SELECT uid, changedAt, ${columns} FROM ${table} WHERE carId=? ORDER BY ${order}, uid`,
      [carId],
    );
  const finish = readFinish(storage.getItemSync(selectedKey(carId)));
  return {
    sharedCar: CAR_FILE_VERSION,
    uid,
    car: values,
    ...(finish && { finish }),
    soundSystems: db
      .getAllSync<{ uid: string; name: string }>(
        'SELECT uid, name FROM paired_route WHERE carId=? ORDER BY uid',
        [carId],
      )
      .filter((system) => isBluetoothAddress(system.uid)),
    trips: rows<SharedTrip>(
      'startedAt, endedAt, distanceKm, averageMovingKmh, missedKm, notMyCar',
      'trip',
      'startedAt',
    ).map((trip) => ({ ...trip, notMyCar: Boolean(trip.notMyCar) })),
    fillUps: rows<SharedFillUp>('time, litres, full', 'fill_up').map((fillUp) => ({
      ...fillUp,
      full: Boolean(fillUp.full),
    })),
    odometerReadings: rows<SharedOdometer>('time, km', 'odometer_reading'),
    levelReadings: rows<SharedLevel>('time, level', 'level_reading'),
    removed: db
      .getAllSync<{ uid: string }>('SELECT uid FROM removed_entry WHERE carId=? ORDER BY uid', [
        carId,
      ])
      .map((row) => row.uid),
  };
}

type Known = { id: number; name: string };

/**
 * The car here that the file is about. `same` is this very car, also when it was removed. `alike` is
 * one with the same sound system that was entered separately: only the driver can say if it is this car.
 */
export function findCar(file: CarFile): { same?: Known; alike?: Known } {
  const same = db.getFirstSync<Known>('SELECT id, name FROM car WHERE uid=?', [file.uid]);
  if (same) return { same };
  for (const system of file.soundSystems) {
    const alike = db.getFirstSync<Known>(
      `SELECT car.id, car.name FROM car JOIN paired_route ON carId=car.id
       WHERE paired_route.uid=? AND archived=0`,
      [system.uid],
    );
    if (alike) return { alike };
  }
  return {};
}

/**
 * The car here is the one that another phone knows as `uid`, so both call it that from now on. Without
 * this each phone could take over the other's name for it, again and again.
 */
export function nameCar(carId: number, uid: string) {
  db.withTransactionSync(() => {
    // An earlier copy that was removed here gives the name up.
    db.runSync('UPDATE car SET uid=lower(hex(randomblob(16))) WHERE uid=? AND id<>?', [uid, carId]);
    db.runSync('UPDATE car SET uid=? WHERE id=?', [uid, carId]);
  });
}

const uidsOf = (sql: string, carId: number) =>
  new Set(db.getAllSync<{ uid: string }>(sql, [carId]).map((row) => row.uid));

/** Whether both phones recorded one drive, as with both people in the car. */
function sameDrive(a: SharedTrip, b: SharedTrip): boolean {
  const together = Math.min(a.endedAt, b.endedAt) - Math.max(a.startedAt, b.startedAt);
  const shorter = Math.min(a.endedAt - a.startedAt, b.endedAt - b.startedAt);
  return together > 0 && together >= shorter / 2;
}

/**
 * Brings the entries of the file and those here together. The later change of an entry wins, and a
 * deleted one stays deleted. An entry this phone would refuse from its own driver is left out too.
 * `into` is the car of `findCar`. Without it the car is new here. Returns the car and how many entries
 * came in, or null when the car itself can't be saved. Reading a file twice changes nothing.
 */
export function mergeCar(
  file: CarFile,
  into: number | undefined,
  now: number,
): { carId: number; added: number } | null {
  if (into === undefined && carProblem(file.car, [])) return null;
  let carId = into ?? 0;
  let added = 0;
  db.withTransactionSync(() => {
    db.execSync('INSERT INTO fleet(active) SELECT 1 WHERE NOT EXISTS (SELECT 1 FROM fleet)');
    const { name, bodyType, tankLitres, averageConsumption } = file.car;
    if (into === undefined)
      carId = db.runSync(
        'INSERT INTO car(uid,name,bodyType,tankLitres,averageConsumption) VALUES(?,?,?,?,?)',
        [file.uid, name, bodyType, tankLitres, averageConsumption],
      ).lastInsertRowId;
    // Both phones call it by one uid from now on.
    else db.runSync('UPDATE car SET uid=?, archived=0 WHERE id=?', [file.uid, carId]);
    db.runSync(
      `UPDATE fleet SET active=?
       WHERE NOT EXISTS (SELECT 1 FROM car WHERE id=active AND archived=0)`,
      [carId],
    );
    for (const system of file.soundSystems)
      // What this driver has paired stands.
      db.runSync('INSERT OR IGNORE INTO paired_route(uid,name,carId) VALUES(?,?,?)', [
        system.uid,
        system.name,
        carId,
      ]);
    added = mergeEntries(file, carId, now);
  });
  const finish = file.finish && readFinish(JSON.stringify(file.finish));
  if (finish && !storage.getItemSync(selectedKey(carId)))
    storage.setItemSync(selectedKey(carId), JSON.stringify(finish));
  changed();
  return { carId, added };
}

function mergeEntries(file: CarFile, carId: number, now: number): number {
  const tank = db.getFirstSync<{ tankLitres: number }>('SELECT tankLitres FROM car WHERE id=?', [
    carId,
  ])!.tankLitres;
  let added = 0;

  for (const uid of file.removed) {
    for (const table of ['fill_up', 'odometer_reading', 'level_reading'])
      db.runSync(`DELETE FROM ${table} WHERE uid=? AND carId=?`, [uid, carId]);
    // A drive recorded here stays: only this phone has its route.
    db.runSync(
      `DELETE FROM trip WHERE uid=? AND carId=?
       AND NOT EXISTS (SELECT 1 FROM trip_point WHERE tripId=trip.id)`,
      [uid, carId],
    );
    db.runSync(
      `INSERT OR IGNORE INTO removed_entry SELECT ?, ?
       WHERE NOT EXISTS (SELECT 1 FROM trip WHERE uid=?)`,
      [carId, uid, uid],
    );
  }
  const removed = uidsOf('SELECT uid FROM removed_entry WHERE carId=?', carId);

  function merge<T extends { uid: string; changedAt: number }>(
    table: string,
    entries: T[],
    columns: (keyof T & string)[],
    /** `others` are the entries of this car without the one in question. */
    fits: (entry: T, others: T[]) => boolean,
    sameAs: (a: T, b: T) => boolean = () => false,
  ) {
    const here = new Map(
      db
        .getAllSync<T>(`SELECT uid, changedAt, ${columns.join(', ')} FROM ${table} WHERE carId=?`, [
          carId,
        ])
        .map((row) => [row.uid, row]),
    );
    for (const entry of entries) {
      if (removed.has(entry.uid)) continue;
      const known = here.get(entry.uid);
      if (known && known.changedAt >= entry.changedAt) continue;
      // An entry of another car here, such as a trip that was given to it.
      if (!known && db.getFirstSync(`SELECT 1 FROM ${table} WHERE uid=?`, [entry.uid])) continue;
      const others = [...here.values()].filter((other) => other.uid !== entry.uid);
      if (!fits(entry, others)) continue;
      if (!known && others.some((other) => sameAs(entry, other))) continue;
      const values = [...columns.map((column) => Number(entry[column])), entry.changedAt];
      if (known)
        db.runSync(
          `UPDATE ${table} SET ${columns.map((column) => `${column}=?`).join(', ')}, changedAt=? WHERE uid=?`,
          [...values, entry.uid],
        );
      else {
        db.runSync(
          `INSERT INTO ${table} (${columns.join(', ')}, changedAt, uid, carId)
           VALUES (${columns.map(() => '?').join(', ')}, ?, ?, ?)`,
          [...values, entry.uid, carId],
        );
        added += 1;
      }
      here.set(entry.uid, entry);
    }
  }

  merge<SharedTrip>(
    'trip',
    file.trips,
    ['startedAt', 'endedAt', 'distanceKm', 'averageMovingKmh', 'missedKm', 'notMyCar'],
    (trip) => trip.endedAt <= now,
    (a, b) => !a.notMyCar && !b.notMyCar && sameDrive(a, b),
  );
  merge<SharedFillUp>(
    'fill_up',
    file.fillUps,
    ['time', 'litres', 'full'],
    (fillUp) => !fillUpProblem(fillUp, tank, now),
    (a, b) =>
      Math.abs(a.time - b.time) <= SAME_PURCHASE_MS && Math.abs(a.litres - b.litres) < 0.01,
  );
  merge<SharedOdometer>(
    'odometer_reading',
    file.odometerReadings,
    ['time', 'km'],
    (reading, others) => !odometerProblem(reading, others, now),
  );
  merge<SharedLevel>(
    'level_reading',
    file.levelReadings,
    ['time', 'level'],
    (reading) => !levelProblem(reading, now),
  );
  return added;
}
