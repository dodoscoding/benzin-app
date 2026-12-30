import { expect, it } from 'vitest';
import {
  cameraFor,
  carUnder,
  dialShare,
  flight,
  follow,
  glide,
  glideMs,
  kmh,
  notFollowing,
  type Following,
} from './driving';

const MINUTE = 60_000;
const drive = (steps: [speed: number, minute: number][], from: Following = notFollowing) =>
  steps.reduce((was, [speed, minute]) => follow(was, speed, minute * MINUTE), from);

it('follows a car once it drives, through a red light, until it is parked', () => {
  expect(drive([[2, 0]]).on).toBe(false);
  expect(drive([[10, 0]]).on).toBe(true);
  expect(
    drive([
      [10, 0],
      [0, 1],
      [0, 3],
      [10, 3.5],
      [0, 4],
      [0, 6],
    ]).on,
  ).toBe(true);
  expect(
    drive([
      [10, 0],
      [0, 1],
      [0, 4],
    ]),
  ).toBe(notFollowing);
  expect(
    drive([
      [10, 0],
      [-1, 1],
      [-1, 9],
    ]).on,
  ).toBe(true); // the speed is unknown
});

it('stays closed for the rest of the drive', () => {
  const closed = { on: false, closed: true };
  expect(
    drive(
      [
        [10, 1],
        [0, 2],
        [10, 3],
        [10, 4],
      ],
      closed,
    ),
  ).toEqual(closed);
  expect(
    drive(
      [
        [0, 1],
        [0, 5],
        [10, 6],
      ],
      closed,
    ).on,
  ).toBe(true);
});

it('gives the same object while nothing changes', () => {
  const on = drive([[10, 0]]);
  expect(follow(on, 12, MINUTE)).toBe(on);
});

it('looks ahead of the car, further at speed', () => {
  const at = { latitude: 35, longitude: 33 };
  const north = cameraFor(at, 0, 10);
  expect(north.center.latitude).toBeGreaterThan(35);
  expect(north.center.longitude).toBeCloseTo(33);
  const east = cameraFor(at, 90, 30);
  expect(east.center.latitude).toBeCloseTo(35);
  expect(east.center.longitude - 33).toBeGreaterThan(north.center.latitude - 35);
});

it('knows where the car is under the tilted map, also between two places', () => {
  const at = { latitude: 35, longitude: 33 };
  const [from, to] = [cameraFor(at, 40, 10), cameraFor({ ...at, latitude: 35.002 }, 40, 25)];
  expect(carUnder(from)?.latitude).toBeCloseTo(35, 6);
  expect(carUnder(from)?.longitude).toBeCloseTo(33, 6);
  expect(carUnder(glide(from, to, 0.5))?.latitude).toBeCloseTo(35.001, 6);
  expect(carUnder({ ...from, pitch: 20 })).toBeNull();
});

it('shows whole kilometres an hour, and none below nought', () => {
  expect([13.9, 0.1, -1].map(kmh)).toEqual([50, 0, 0]);
  expect([0, 75 / 3.6, 90].map(dialShare)).toEqual([0, 0.5, 1]);
});

it('glides from one place to the next, and turns the short way', () => {
  const at = { latitude: 35, longitude: 33 };
  const [from, to] = [cameraFor(at, 350, 10), cameraFor({ ...at, latitude: 35.01 }, 20, 20)];
  const start = glide(from, to, 0);
  expect(start.heading).toBe(350);
  expect(start.center.latitude).toBeCloseTo(from.center.latitude);
  const end = glide(from, to, 1.2);
  expect(end.heading).toBeCloseTo(20);
  expect(end.center.latitude).toBeCloseTo(to.center.latitude);
  const half = glide(from, to, 0.5);
  expect(half.heading).toBeCloseTo(5);
  expect(half.altitude).toBeCloseTo((from.altitude + to.altitude) / 2);
  expect(glide(to, from, 0.5).heading).toBeCloseTo(5);
  const above = { ...from, pitch: 0, altitude: to.altitude * 9 };
  expect(glide(above, to, 0.5).altitude).toBeCloseTo(to.altitude * 3);
  expect([100, 1000, 9000].map(glideMs)).toEqual([300, 1000, 1500]);
});

it('keeps the car on its way while the map turns in a sharp bend', () => {
  const [before, after] = [
    { latitude: 35, longitude: 33 },
    { latitude: 35.0001, longitude: 33.0001 },
  ];
  const [from, to] = [cameraFor(before, 350, 8), cameraFor(after, 80, 5)];
  for (const part of [0.25, 0.5, 0.75]) {
    const car = carUnder(glide(from, to, part))!;
    expect(car.latitude).toBeCloseTo(35 + 0.0001 * part, 6);
    expect(car.longitude).toBeCloseTo(33 + 0.0001 * part, 6);
  }
});

it('flies down to a place without passing it, and arrives exactly', () => {
  const at = { latitude: 35, longitude: 33 };
  const to = cameraFor(at, 10, 0);
  const from = {
    center: { latitude: 36, longitude: 33 },
    heading: 350,
    pitch: 0,
    altitude: 80_000,
  };
  expect(flight(from, to, 0)).toEqual(from);
  expect(flight(from, to, 1)).toBe(to);
  const steps = [0.2, 0.4, 0.6, 0.8].map((part) => flight(from, to, part));
  for (const [i, step] of steps.entries()) {
    expect(step.altitude).toBeLessThan(steps[i - 1]?.altitude ?? from.altitude);
    // The place it goes to is never further from the middle than it was, for the height.
    const off = (step.center.latitude - to.center.latitude) / step.altitude;
    expect(off).toBeLessThanOrEqual((36 - to.center.latitude) / from.altitude + 1e-9);
  }
});
