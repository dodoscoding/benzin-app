import type { Finish } from '../garage/garage';
import type { SavedCar } from '../db/rules';
import { isBluetoothAddress } from '../tracking/soundSystem';

/** Change it when an older app would misread the file. */
export const CAR_FILE_VERSION = 1;

type Entry = { uid: string; changedAt: number };
export type SharedTrip = Entry & {
  startedAt: number;
  endedAt: number;
  distanceKm: number;
  averageMovingKmh: number;
  missedKm: number;
  notMyCar: boolean;
};
export type SharedFillUp = Entry & { time: number; litres: number; full: boolean };
export type SharedOdometer = Entry & { time: number; km: number };
export type SharedLevel = Entry & { time: number; level: number };

/** Lets one phone join the car's drivers, once (sync.ts). */
export type Invitation = { share: string; code: string; key: string };

/** One car as another phone gets it. It never holds a route, a place or a due date. */
export type CarFile = {
  sharedCar: number;
  uid: string;
  car: SavedCar;
  finish?: Finish;
  soundSystems: { uid: string; name: string }[];
  trips: SharedTrip[];
  fillUps: SharedFillUp[];
  odometerReadings: SharedOdometer[];
  levelReadings: SharedLevel[];
  /** The uids of entries that were deleted, or trips that were given to another car. */
  removed: string[];
  invitation?: Invitation;
};

/** Longer lists come from no car. */
const MOST = 100_000;
const UID = /^[0-9a-f]{32}$/;

type Fields = Record<string, unknown>;
const isUid = (value: unknown): value is string => typeof value === 'string' && UID.test(value);
const isTime = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) >= 0;
const isAmount = (value: unknown): value is number => Number.isFinite(value) && Number(value) >= 0;
const isName = (value: unknown): value is string =>
  typeof value === 'string' && value.trim() !== '' && value.length <= 200;

function list<T>(value: unknown, read: (fields: Fields) => T): T[] {
  if (!Array.isArray(value) || value.length > MOST) throw Error('Not a list');
  return value.map((item) => read(Object(item)));
}

function check(...right: boolean[]) {
  if (right.includes(false)) throw Error('Wrong value');
}

/** A clock that is ahead must not make an entry win over every later change. */
const entry = ({ uid, changedAt }: Fields, now: number): Entry => {
  if (!isUid(uid) || !isTime(changedAt)) throw Error('Not an entry');
  return { uid, changedAt: Math.min(changedAt, now) };
};

/**
 * Reads a file that came from someone else, so nothing in it is taken on trust. Whether an entry fits
 * the car is only checked when it is saved. Null when it is no car, 'newer' when this app is too old.
 */
export function readCarFile(text: string, now: number): CarFile | 'newer' | null {
  try {
    const data: Fields = Object(JSON.parse(text));
    if (!Number.isSafeInteger(data.sharedCar)) return null;
    if (Number(data.sharedCar) > CAR_FILE_VERSION) return 'newer';
    const { name, bodyType, tankLitres, averageConsumption }: Fields = Object(data.car);
    if (!isUid(data.uid) || !isName(name)) return null;
    if (bodyType !== 'sedan' && bodyType !== 'hatchback' && bodyType !== 'suv') return null;
    if (!isAmount(tankLitres) || !isAmount(averageConsumption)) return null;
    const finish: Fields = Object(data.finish);
    const { share, code, key }: Fields = Object(data.invitation);
    return {
      sharedCar: CAR_FILE_VERSION,
      uid: data.uid,
      car: { name: name.trim(), bodyType, tankLitres, averageConsumption },
      ...(typeof finish.id === 'string' &&
        typeof finish.color === 'string' && { finish: { id: finish.id, color: finish.color } }),
      soundSystems: list(data.soundSystems, ({ uid, name: system }) => {
        if (typeof uid !== 'string' || !isName(system)) throw Error('Not a sound system');
        check(isBluetoothAddress(uid));
        return { uid: uid.toUpperCase(), name: system };
      }),
      trips: list(data.trips, (trip) => {
        const { startedAt, endedAt, distanceKm, averageMovingKmh, missedKm, notMyCar } = trip;
        if (!isTime(startedAt) || !isTime(endedAt) || !isAmount(distanceKm)) throw Error('No trip');
        if (!isAmount(averageMovingKmh) || !isAmount(missedKm)) throw Error('No trip');
        check(startedAt <= endedAt, missedKm <= distanceKm, typeof notMyCar === 'boolean');
        return {
          ...entry(trip, now),
          startedAt,
          endedAt,
          distanceKm,
          averageMovingKmh,
          missedKm,
          notMyCar: notMyCar === true,
        };
      }),
      fillUps: list(data.fillUps, (fillUp) => {
        const { time, litres, full } = fillUp;
        if (!isTime(time) || !isAmount(litres)) throw Error('No fill-up');
        check(typeof full === 'boolean');
        return { ...entry(fillUp, now), time, litres, full: full === true };
      }),
      odometerReadings: list(data.odometerReadings, (reading) => {
        const { time, km } = reading;
        if (!isTime(time) || !isAmount(km)) throw Error('No odometer reading');
        return { ...entry(reading, now), time, km };
      }),
      levelReadings: list(data.levelReadings, (reading) => {
        const { time, level } = reading;
        if (!isTime(time) || !isAmount(level)) throw Error('No level reading');
        return { ...entry(reading, now), time, level };
      }),
      removed: Array.isArray(data.removed) ? data.removed.slice(0, MOST).filter(isUid) : [],
      ...(isUid(share) &&
        isUid(code) &&
        typeof key === 'string' &&
        /^[0-9a-f]{64}$/.test(key) && { invitation: { share, code, key } }),
    };
  } catch {
    return null;
  }
}
