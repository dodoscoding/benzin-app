import { rangeDisplay } from './main';

/** The example car of the tutorial. None of it is ever saved. */
export const EXAMPLE = { tankLitres: 50, per100Km: 7.2 };

/** Width over height of cars/sedan.png, which is 1036 × 320. */
export const SEDAN_ASPECT = 1036 / 320;

// Page 1 starts with 34 litres, and the whole road is 180 km long.
const DRIVE_LITRES = 34;
const DRIVE_KM = 180;

/** The distance driven and the range left, with the car this far along the road, from 0 to 1. */
export function drivenTo(position: number) {
  const distance = Math.round(position * DRIVE_KM);
  const range = (DRIVE_LITRES / EXAMPLE.per100Km) * 100 - distance;
  return { distance, km: rangeDisplay(range).km };
}

/** The car's width, and how far it can be dragged, on a road this wide. It moves with the finger. */
export function driveTravel(road: number) {
  const car = Math.min(236, Math.round(road * 0.6));
  return { car, travel: road - car - 44 };
}

/** Where the car is after a drag of `dx` points from `start`. */
export function drivePosition(start: number, dx: number, travel: number) {
  return Math.min(1, Math.max(0, start + dx / travel));
}

/** The distance of the trip that letting go here records, or null when it records none. */
export function savedTrip(position: number, last: number | null) {
  const { distance } = drivenTo(position);
  return distance < 5 || distance === last ? null : distance;
}

/** One tick for every 10 km the shown range dropped. */
export function ticksBetween(before: number, after: number) {
  return Math.max(0, Math.round((before - after) / 10));
}

// iOS drops haptics that follow each other too closely.
const TICK_GAP_MS = 50;

/** When to play `count` haptics that are due now, after the last one already planned. */
export function tickTimes(count: number, now: number, last: number) {
  const first = Math.max(now, last + TICK_GAP_MS);
  return Array.from({ length: count }, (_, i) => first + i * TICK_GAP_MS);
}

/** From here the liquid covers the screen, and the page changes underneath. */
export const COVERED_AT = 0.42;
/** When the liquid has drained off again. */
export const CURTAIN_SECONDS = 1;

const ease = (p: number) => (p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2);
const part = (t: number, from: number, to: number) =>
  Math.min(1, Math.max(0, (t - from) / (to - from)));

/**
 * The share of the screen the liquid covers, t seconds after "Başla". It ends and starts past the
 * edges, so that no wave shows there.
 */
export function curtainLevel(t: number) {
  return -0.1 + 1.2 * (ease(part(t, 0, 0.4)) - ease(part(t, 0.48, 0.95)));
}
