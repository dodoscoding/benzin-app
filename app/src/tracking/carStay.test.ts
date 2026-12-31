import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CarStay, type Connection } from './carStay';
import { TripRecorder } from './recorder';
import type { Trip, TripPoint } from './trip';

vi.mock('expo-sqlite/kv-store', () => ({
  default: { getItemSync: () => null, setItemSync() {}, removeItemSync() {} },
}));

const MIN = 60_000;
let open: TripPoint[];
let trips: Trip[];
let connection: Connection;
let awake: boolean[];
let recorder: TripRecorder;
let stay: CarStay;
let km: number;

const here = (speed = 20): TripPoint => ({
  id: String(Math.random()),
  time: Date.now(),
  latitude: 35 + km / 111.195,
  longitude: 33,
  accuracy: 5,
  speed,
});
/** As tracker.ts passes them on: the connection is checked first. */
const motion = (isMoving: boolean) => {
  stay.check();
  recorder.motion(isMoving, here(0));
};
function drive(minutes: number) {
  motion(true);
  for (let i = 0; i < minutes * 6; i++) {
    vi.advanceTimersByTime(10_000);
    km += 0.2;
    stay.check();
    recorder.point(here(), true);
  }
}
/** iOS says that the car stands after 5 minutes. */
const stand = () => {
  vi.advanceTimersByTime(5 * MIN);
  motion(false);
};
const change = (to: Connection) => {
  connection = to;
  stay.check(true);
};
const wait = (minutes: number) => {
  for (let i = 0; i < minutes; i++) {
    vi.advanceTimersByTime(MIN);
    stay.check(true); // the heartbeat
  }
};

beforeEach(() => {
  vi.useFakeTimers({ now: 1_000 * MIN });
  open = [];
  trips = [];
  awake = [];
  km = 0;
  connection = 'same';
  recorder = new TripRecorder(
    {
      addPoint: (p) => void open.push(p),
      openPoints: () => [...open],
      closeOpenPoints: () => void (open = []),
    },
    (trip) => trips.push(trip),
    () => connection === 'same',
  );
  stay = new CarStay(recorder, () => connection, (on) => void awake.push(on));
  recorder.resume(false, Date.now());
});
afterEach(() => vi.useRealTimers());

it('keeps home, market and home one trip while the phone stays connected', () => {
  drive(5);
  stand();
  wait(40);
  expect(trips).toEqual([]);
  drive(5);
  change('none');
  stand();
  expect(trips).toHaveLength(1);
  expect(trips[0].distanceKm).toBeCloseTo(12, 0);
  expect(awake).toEqual([true, false]);
});

it('ends the trip at the stop once the driver has left the car there', () => {
  drive(5);
  const arrived = Date.now();
  stand();
  wait(10);
  change('none');
  expect(trips).toEqual([]);
  vi.advanceTimersByTime(2 * MIN); // no heartbeat needed
  expect(trips).toHaveLength(1);
  expect(trips[0].endedAt).toBe(arrived);
  expect(awake).toEqual([true, false]);
});

it('goes on when starting the engine interrupts the connection', () => {
  drive(5);
  stand();
  wait(10);
  change('none');
  vi.advanceTimersByTime(20_000);
  drive(1);
  change('same');
  drive(4);
  vi.advanceTimersByTime(5 * MIN);
  expect(trips).toEqual([]);
});

it('begins a new trip when the connection was lost while iOS had suspended the app', () => {
  drive(5);
  stand();
  vi.setSystemTime(Date.now() + 60 * MIN);
  connection = 'none';
  motion(true);
  expect(trips).toHaveLength(1);
  drive(5);
  stand();
  expect(trips).toHaveLength(2);
});

it('ends it at once when another car connects, and after 3 hours in any case', () => {
  drive(5);
  stand();
  change('other');
  expect(trips).toHaveLength(1);
  connection = 'same';
  drive(5);
  stand();
  wait(179);
  expect(trips).toHaveLength(1);
  wait(2);
  expect(trips).toHaveLength(2);
  expect(awake.at(-1)).toBe(false);
});

it('ends as before in a car that is not connected', () => {
  connection = 'none';
  drive(5);
  stand();
  expect(trips).toHaveLength(1);
  expect(awake).toEqual([]);
});

it('goes on after a relaunch during a short stop, but not after a long one', () => {
  drive(5);
  recorder.resume(false, Date.now() + 5 * MIN);
  expect(trips).toEqual([]);
  recorder.resume(false, Date.now() + 11 * MIN);
  expect(trips).toHaveLength(1);
});
