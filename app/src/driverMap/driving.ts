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

/** How much of the dial is filled. It is full at this many kilometres an hour. */
const FULL_KMH = 150;
export const dialShare = (speed: number) => Math.min(1, kmh(speed) / FULL_KMH);

/** How far ahead of the car the middle of the tilted map lies. More of the road shows at speed. */
const aheadM = (speed: number) => 80 + Math.max(0, speed) * 2.5;
/** Always as many times higher as the middle is ahead, so that the car stays at one place of the screen. */
const HIGHER = 4.75;
const PITCH = 55;
export const M_PER_DEGREE = 111_320;

/** So many metres from a place, in a direction. */
export function away({ latitude, longitude }: Position, heading: number, metres: number): Position {
  const angle = (heading * Math.PI) / 180;
  const narrow = Math.cos((latitude * Math.PI) / 180);
  return {
    latitude: latitude + (metres * Math.cos(angle)) / M_PER_DEGREE,
    longitude: longitude + (metres * Math.sin(angle)) / (M_PER_DEGREE * narrow),
  };
}

/** Where a map looks from that turns with the car. A car that stands keeps its last direction. */
export function cameraFor(at: Position, heading: number, speed: number) {
  const metres = aheadM(speed);
  return {
    center: away(at, heading, metres),
    heading,
    pitch: PITCH,
    altitude: metres * HIGHER,
  };
}

export type Camera = ReturnType<typeof cameraFor>;

/** Where the car is under a driving view. Null while the map is still tilting. */
export const carUnder = ({ center, heading, pitch, altitude }: Camera) =>
  pitch === PITCH ? away(center, heading, -altitude / HIGHER) : null;

/**
 * Between two cameras, for a map that has to be moved frame by frame: Apple's jumps to each new place in
 * a quarter of a second, whatever time it is given, and then stands until the next.
 */
export function glide(from: Camera, to: Camera, progress: number): Camera {
  const part = Math.min(1, Math.max(0, progress));
  const between = (a: number, b: number) => a + (b - a) * part;
  // The short way round, also past north.
  const turn = ((to.heading - from.heading + 540) % 360) - 180;
  const heading = (from.heading + turn * part + 360) % 360;
  const [a, b] = [carUnder(from), carUnder(to)];
  // The map turns around the car. Around its own middle it would take the car off the road in a bend.
  const [start, end] = a && b ? [a, b] : [from.center, to.center];
  const place = {
    latitude: between(start.latitude, end.latitude),
    longitude: between(start.longitude, end.longitude),
  };
  return {
    center: a && b ? away(place, heading, between(from.altitude, to.altitude) / HIGHER) : place,
    heading,
    pitch: between(from.pitch, to.pitch),
    // While it tilts it also comes down a long way, which looks even only in equal shares.
    altitude:
      from.pitch === to.pitch
        ? between(from.altitude, to.altitude)
        : from.altitude * (to.altitude / from.altitude) ** part,
  };
}

/** Between two cameras far apart, slowly at both ends. What is looked for stays in sight on the way down. */
export function flight(from: Camera, to: Camera, progress: number): Camera {
  if (progress >= 1) return to;
  const part = progress <= 0 ? 0 : progress ** 2 * (3 - 2 * progress);
  const altitude = from.altitude * (to.altitude / from.altitude) ** part;
  const apart = from.altitude - to.altitude;
  const moved = Math.abs(apart) < 1 ? part : (from.altitude - altitude) / apart;
  return { ...glide(from, to, part), center: glide(from, to, moved).center, altitude };
}

/** How long to take to the next position: until the one after it is due. */
export const glideMs = (sinceLast: number) => Math.min(1500, Math.max(300, sinceLast));

/** What a flat map shows after the tilted one: the same place, from above. */
export const flatCamera = ({ latitude, longitude }: Region | Position) => ({
  center: { latitude, longitude },
  heading: 0,
  pitch: 0,
});
