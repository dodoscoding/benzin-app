import type { FillUp, LevelReading, OdometerReading, Trip } from 'fuel-engine';
import { stopsOf } from '../tracking/stops';
import { readRoute, tripStore } from '../tracking/store';
import { summariseTrip } from '../tracking/trip';
import type { Drive } from '../screens/trips';
import { changed, subscribe } from './changes';
import { fleet, unwantedDrive } from './fleet';
import { db } from './database';
import {
  carProblem,
  fillUpProblem,
  levelProblem,
  odometerProblem,
  readingBefore,
  unusualValues,
  type CarProblem,
  type FillUpProblem,
  type LevelProblem,
  type OdometerProblem,
  type SavedCar,
} from './rules';

export { subscribe };

type Saved<T> = T & { id: number };

/** Everything stored about the car. It can be passed to the fuel engine as it is. */
export type SavedHistory = {
  car: SavedCar;
  trips: readonly (Trip & { id: number | null; missedKm?: number })[]; // null for the trip in progress
  fillUps: readonly Saved<FillUp>[];
  odometerReadings: readonly Saved<OdometerReading>[];
  levelReadings: readonly Saved<LevelReading>[];
};

let cached: SavedHistory | null | undefined;
// Screens import `subscribe` from here, so this runs first and they always read the new history.
subscribe(() => {
  cached = undefined;
});

/** The stored history, or null before a car is saved. The same object until something changes. */
export function readHistory(): SavedHistory | null {
  if (cached === undefined) cached = loadHistory();
  return cached;
}

/** A saved trip's points never change, so its stops are worked out once. */
const savedStops = new Map<string, NonNullable<Trip['stops']>>();

/** An entry the driver is still typing is seldom older. Once saved, any entry finds its trip. */
const RECENT_MS = 7 * 24 * 3_600_000;

/**
 * Adds where the car stood on the way, which the fuel engine keeps apart from the driving. It only
 * matters to an entry made during the trip, and there may be years of trips, so the points of the
 * others aren't read.
 */
function withStops<T extends Trip & { id: number | null }>(
  trip: T,
  entered: readonly { time: number }[],
): T {
  // The times keep a new database from getting the stops of another trip with the same id.
  const key = `${trip.id} ${trip.startedAt} ${trip.endedAt}`;
  let stops = savedStops.get(key);
  if (!stops) {
    const needed =
      Date.now() - trip.endedAt < RECENT_MS ||
      entered.some(({ time }) => time > trip.startedAt && time < trip.endedAt);
    if (!needed) return trip;
    stops = stopsOf(readRoute(trip)).map(({ from, until }) => ({ from, until }));
    if (trip.id !== null) savedStops.set(key, stops);
  }
  return stops.length ? { ...trip, stops } : trip;
}

/** A removed car's history is only read when asked for. */
export function loadHistory(id = fleet().active, removedToo = false): SavedHistory | null {
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  const car = db.getFirstSync<SavedCar>(
    `SELECT name, bodyType, tankLitres, averageConsumption FROM car WHERE id=${id}${removedToo ? '' : ' AND archived=0'}`,
  );
  if (!car) return null;
  const trips = db
    .getAllSync<Saved<Trip> & { missedKm: number }>(
      `SELECT id, startedAt, endedAt, distanceKm, averageMovingKmh, notMyCar, missedKm
       FROM trip WHERE carId=${id} ORDER BY startedAt`,
    )
    .map((trip) => ({ ...trip, notMyCar: Boolean(trip.notMyCar) }));
  const { riding } = fleet();
  // A drive whose car isn't recognised counts for none, as it will once it is saved.
  const current = riding === id
    ? summariseTrip(tripStore.openPoints(), tripStore.parked())
    : null;
  const fillUps = db
    .getAllSync<Saved<FillUp>>(
      `SELECT id, time, litres, full FROM fill_up WHERE carId=${id} ORDER BY time`,
    )
    .map((fillUp) => ({ ...fillUp, full: Boolean(fillUp.full) }));
  const odometerReadings = db.getAllSync<Saved<OdometerReading>>(
    `SELECT id, time, km FROM odometer_reading WHERE carId=${id} ORDER BY time`,
  );
  const levelReadings = db.getAllSync<Saved<LevelReading>>(
    `SELECT id, time, level FROM level_reading WHERE carId=${id} ORDER BY time`,
  );
  const entered = [...fillUps, ...odometerReadings, ...levelReadings];
  const all = current ? [...trips, { ...current, id: null, notMyCar: false }] : trips;
  return {
    car,
    trips: all.map((trip) => withStops(trip, entered)),
    fillUps,
    odometerReadings,
    levelReadings,
  };
}

/** The trips whose car isn't known, with the one in progress. They take no fuel from any car. */
export function unknownTrips(): Drive[] {
  const saved = db.getAllSync<Saved<Trip> & { missedKm: number }>(
    `SELECT id, startedAt, endedAt, distanceKm, averageMovingKmh, missedKm
     FROM trip WHERE carId=0 ORDER BY startedAt DESC`,
  );
  const current =
    fleet().riding === 0 && !unwantedDrive()
      ? summariseTrip(tripStore.openPoints(), tripStore.parked())
      : null;
  return [...(current ? [{ ...current, id: null }] : []), ...saved].map((trip) => ({
    ...trip,
    fuelLitres: 0,
    excluded: true,
    unknown: true,
  }));
}

/**
 * Saves the car, or changes it and keeps its history. Returns why it was refused, or null when
 * saved. For 'unusualValues', ask the driver about `unusualValues(car)` and pass `confirmed`.
 */
export function saveCar(car: SavedCar, confirmed = false): CarProblem | 'unusualValues' | null {
  const problem = carProblem(car, readHistory()?.fillUps ?? []);
  if (problem) return problem;
  if (!confirmed && unusualValues(car).length > 0) return 'unusualValues';
  db.execSync('INSERT INTO fleet(active) SELECT 1 WHERE NOT EXISTS (SELECT 1 FROM fleet)');
  db.runSync(
    // Not REPLACE, which would make it a new car with a new uid.
    `INSERT INTO car (id, name, bodyType, tankLitres, averageConsumption)
     VALUES ((SELECT active FROM fleet), ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET name = excluded.name, bodyType = excluded.bodyType,
       tankLitres = excluded.tankLitres, averageConsumption = excluded.averageConsumption,
       archived = 0`,
    [car.name.trim(), car.bodyType, car.tankLitres, car.averageConsumption],
  );
  changed();
  return null;
}

/** Marks a finished trip as made in another car, or takes that back. */
export function setNotMyCar(tripId: number, notMyCar: boolean): void {
  db.runSync('UPDATE trip SET notMyCar = ? WHERE carId=(SELECT active FROM fleet) AND id = ?', [
    Number(notMyCar),
    tripId,
  ]);
  changed();
}

/** Adding and changing return why the entry was refused, or null when it was saved. */
function entries<T extends { time: number }, Problem extends string>(
  table: string,
  columns: (keyof T & string)[],
  findProblem: (entry: T, history: SavedHistory, id: number | null) => Problem | null,
) {
  const values = (entry: T) => columns.map((name) => Number(entry[name]));
  const refuse = (entry: T, id: number | null) => {
    const history = readHistory();
    return history ? findProblem(entry, history, id) : ('noCar' as const);
  };
  return {
    /** `alongside` gets the new id and is saved together with the entry: both or neither. */
    add(entry: T, alongside?: (id: number) => void): Problem | 'noCar' | null {
      const problem = refuse(entry, null);
      if (problem) return problem;
      const marks = columns.map(() => '?').join(', ');
      db.withTransactionSync(() => {
        const { lastInsertRowId } = db.runSync(
          `INSERT INTO ${table} (carId, ${columns.join(', ')}) VALUES ((SELECT active FROM fleet), ${marks})`,
          values(entry),
        );
        alongside?.(lastInsertRowId);
      });
      changed();
      return null;
    },
    change(id: number, entry: T): Problem | 'noCar' | 'notFound' | null {
      const problem = refuse(entry, id);
      if (problem) return problem;
      const { changes } = db.runSync(
        `UPDATE ${table} SET ${columns.map((name) => `${name} = ?`).join(', ')} WHERE id = ? AND carId=(SELECT active FROM fleet)`,
        [...values(entry), id],
      );
      if (changes === 0) return 'notFound';
      changed();
      return null;
    },
    /** Permanent, so ask the driver first. */
    remove(id: number): void {
      db.runSync(`DELETE FROM ${table} WHERE id = ? AND carId=(SELECT active FROM fleet)`, [id]);
      changed();
    },
  };
}

export const fillUps = entries<FillUp, FillUpProblem>(
  'fill_up',
  ['time', 'litres', 'full'],
  (fillUp, { car }) => fillUpProblem(fillUp, car.tankLitres, Date.now()),
);

/**
 * Saves a fill-up that answers a station question. `closeQuestion` runs together with it: both or
 * neither. Returns why the fill-up was refused, or null when saved.
 */
export function addAnswer(fillUp: FillUp, closeQuestion: () => void) {
  return fillUps.add(fillUp, (id) => {
    db.runSync('UPDATE fill_up SET answersQuestion = 1 WHERE id = ?', [id]);
    closeQuestion();
  });
}

/**
 * Whether a fill-up of this car from this period was typed by hand, or of any car for 0. An answer to
 * a station question was not.
 */
export function hasTypedFillUp(carId: number, from: number, to: number): boolean {
  const typed =
    'SELECT id FROM fill_up WHERE ? IN (0, carId) AND answersQuestion = 0 AND time BETWEEN ? AND ?';
  return db.getFirstSync(typed, [carId, from, to]) !== null;
}

export const odometerReadings = entries<OdometerReading, OdometerProblem>(
  'odometer_reading',
  ['time', 'km'],
  (reading, history, id) => {
    const others = history.odometerReadings.filter((other) => other.id !== id);
    return odometerProblem(reading, others, Date.now());
  },
);

export const levelReadings = entries<LevelReading, LevelProblem>(
  'level_reading',
  ['time', 'level'],
  (reading) => levelProblem(reading, Date.now()),
);

/**
 * Saves a fill-up and the level the driver corrected while typing it: both or neither. Returns why
 * one was refused, or null when saved.
 */
export function addFillUpWithLevel(fillUp: FillUp, level: number) {
  const reading = readingBefore(fillUp, level);
  return (
    levelProblem(reading, Date.now()) ??
    fillUps.add(fillUp, () => {
      db.runSync(
        'INSERT INTO level_reading (carId, time, level) VALUES ((SELECT active FROM fleet), ?, ?)',
        [reading.time, reading.level],
      );
    })
  );
}

/**
 * Saves the car, then a chosen level as a level reading with the time of saving. 'levelNotSaved'
 * means only the car was saved, so saving again is safe.
 */
export function saveCarAndLevel(car: SavedCar, level: number | null, confirmed = false) {
  const problem = saveCar(car, confirmed);
  if (problem || level === null) return problem;
  try {
    if (!levelReadings.add({ time: Date.now(), level })) return null;
  } catch (e) {
    console.error('Level not saved', e);
  }
  return 'levelNotSaved' as const;
}

export function addCar(car: SavedCar, level: number | null, confirmed = false) {
  const problem = carProblem(car, []);
  if (problem) return problem;
  if (!confirmed && unusualValues(car).length) return 'unusualValues' as const;
  db.withTransactionSync(() => {
    const id = db.runSync(
      'INSERT INTO car(name,bodyType,tankLitres,averageConsumption) VALUES(?,?,?,?)',
      [car.name.trim(), car.bodyType, car.tankLitres, car.averageConsumption],
    ).lastInsertRowId;
    if (level !== null) {
      const time = Date.now();
      if (levelProblem({ time, level }, time)) throw Error('Invalid level');
      db.runSync('INSERT INTO level_reading(time,level,carId) VALUES(?,?,?)', [time, level, id]);
    }
    db.runSync('UPDATE fleet SET active=?', [id]);
  });
  changed();
  return null;
}
