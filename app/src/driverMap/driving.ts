import type { Region } from '../screens/keepRegion';
import type { Position } from '../tracking/trip';

/** How the open map follows a car. */
export type Following = {
  on: boolean;
  /** The driver closed the view during this drive, so it doesn't open again by itself. */
  closed: boolean;
  /** Since when the car stands. */
  stoodSince?: number;
};
export const notFollowing: Following = { on: false, closed: false };

const DRIVING_MPS = 7;
const STANDING_MPS = 1;
/** Longer than a red light. */
const PARKED_MS = 3 * 60_000;

/** The view opens by itself once the car drives, and closes once it was parked. */
export function follow(was: Following, speed: number, now: number): Following {
  if (speed >= DRIVING_MPS) {
    if (was.closed) return was.stoodSince === undefined ? was : { on: false, closed: true };
    return was.on && was.stoodSince === undefined ? was : { on: true, closed: false };
  }
  if (speed >= STANDING_MPS || speed < 0 || was === notFollowing) return was;
  if (was.stoodSince === undefined) return { ...was, stoodSince: now };
  return now - was.stoodSince >= PARKED_MS ? notFollowing : was;
}

export const kmh = (speed: number) => Math.max(0, Math.round(speed * 3.6));

/** How far ahead of the car the middle of the tilted map lies. More of the road shows at speed. */
const aheadM = (speed: number) => 150 + Math.max(0, speed) * 8;

/** Where a map looks from that turns with the car. A car that stands keeps its last direction. */
export function cameraFor(at: Position, heading: number, speed: number) {
  const metres = aheadM(speed);
  const angle = (heading * Math.PI) / 180;
  const north = (metres * Math.cos(angle)) / 111_320;
  const east = (metres * Math.sin(angle)) / (111_320 * Math.cos((at.latitude * Math.PI) / 180));
  return {
    center: { latitude: at.latitude + north, longitude: at.longitude + east },
    heading,
    pitch: 55,
    altitude: 700 + metres * 2,
  };
}

/** What a flat map shows after the tilted one: the same place, from above. */
export const flatCamera = ({ latitude, longitude }: Region | Position) => ({
  center: { latitude, longitude },
  heading: 0,
  pitch: 0,
});
