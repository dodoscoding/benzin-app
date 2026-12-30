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

export type Camera = ReturnType<typeof cameraFor>;

/**
 * Between two cameras, for a map that has to be moved frame by frame: Apple's jumps to each new place in
 * a quarter of a second, whatever time it is given, and then stands until the next.
 */
export function glide(from: Camera, to: Camera, progress: number): Camera {
  const part = Math.min(1, Math.max(0, progress));
  const between = (a: number, b: number) => a + (b - a) * part;
  // The short way round, also past north.
  const turn = ((to.heading - from.heading + 540) % 360) - 180;
  return {
    center: {
      latitude: between(from.center.latitude, to.center.latitude),
      longitude: between(from.center.longitude, to.center.longitude),
    },
    heading: (from.heading + turn * part + 360) % 360,
    pitch: between(from.pitch, to.pitch),
    altitude: between(from.altitude, to.altitude),
  };
}

/** How long to take to the next position: until the one after it is due. */
export const glideMs = (sinceLast: number) => Math.min(1500, Math.max(300, sinceLast));

/** What a flat map shows after the tilted one: the same place, from above. */
export const flatCamera = ({ latitude, longitude }: Region | Position) => ({
  center: { latitude, longitude },
  heading: 0,
  pitch: 0,
});
