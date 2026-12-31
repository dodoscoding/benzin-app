export type TripPoint = {
  id: string;
  time: number; // ms since epoch
  latitude: number;
  longitude: number;
  accuracy: number; // metres
  speed: number; // m/s, negative when unknown
};

export type Trip = {
  startedAt: number;
  endedAt: number;
  distanceKm: number;
  averageMovingKmh: number;
  /** The part of the distance that was driven before the recording began: an estimate. */
  missedKm?: number;
};

export const MAX_ACCURACY_M = 50;
const MIN_TRIP_KM = 0.5;
const DRIVING_MPS = 7; // about 25 km/h: faster than walking or running
const MIN_DRIVING_POINTS = 3;
const ROLLING_MPS = 4; // trims the walk to and from the car
const MOVING_MPS = 1.5;
const EARTH_RADIUS_KM = 6371;

const radians = (degrees: number) => (degrees * Math.PI) / 180;

export type Position = Pick<TripPoint, 'latitude' | 'longitude'>;
/** A point of a drawn route. Made-up routes have no speeds or times. */
export type RoutePoint = Position & Partial<Pick<TripPoint, 'speed' | 'time'>>;

export function distanceKm(a: Position, b: Position): number {
  const dLat = radians(b.latitude - a.latitude);
  const dLon = radians(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export const isAccurate = (p: TripPoint) => p.accuracy >= 0 && p.accuracy <= MAX_ACCURACY_M;

export const isDriving = (p: TripPoint) => p.speed >= DRIVING_MPS;

/** Tells a car trip from a walk. */
export const hasDriving = (points: TripPoint[]) =>
  points.filter(isDriving).length >= MIN_DRIVING_POINTS;

/** Longer gaps say more about the phone than about the car, such as a bus ride without it. */
const MAX_MISSED_KM = 2;
/** The first positions of a woken app can have no speed yet, or one that is too low. */
const SETTLING_MS = 20_000;
/** A car that stood when the app was woken has barely moved until it drives. A walk to it has. */
const STOOD_KM = 0.06;

/**
 * The way from where the car was parked to the first point. iOS wakes the app only some hundred
 * metres into a drive. It is a straight line, so it is never too long for the way that was driven.
 * Nothing is missing when the points begin with a walk to the car: then the start was recorded. Standing
 * there first tells the opposite, as the car was driven to that place, such as a short stop on the way.
 */
function missedStart(usable: TripPoint[], driven: TripPoint[], parked: Position | null): number {
  if (!parked) return 0;
  const settling = driven[0].time - usable[0].time <= SETTLING_MS;
  if (!settling && distanceKm(usable[0], driven[0]) > STOOD_KM) return 0;
  const km = distanceKm(parked, driven[0]);
  return km > MAX_MISSED_KM ? 0 : km;
}

/** Why points make no trip: too inaccurate, never at driving speed, or too short. */
export type TripProblem = 'inaccurate' | 'slow' | 'short';

/** Turns recorded points into a car trip, or null when they are not one. */
export function summariseTrip(points: TripPoint[], parked: Position | null = null): Trip | null {
  const result = judgeTrip(points, parked);
  return typeof result === 'string' ? null : result;
}

/** `parked` is where the car stood before, when that is known. */
export function judgeTrip(points: TripPoint[], parked: Position | null = null): Trip | TripProblem {
  const usable = points.filter(isAccurate).sort((a, b) => a.time - b.time);

  if (usable.length < MIN_DRIVING_POINTS) return 'inaccurate';
  if (!hasDriving(usable)) return 'slow';

  const first = usable.findIndex((p) => p.speed >= ROLLING_MPS);
  const last = usable.findLastIndex((p) => p.speed >= ROLLING_MPS);
  const driven = usable.slice(first, last + 1);

  let totalKm = 0;
  let movingKm = 0;
  let movingHours = 0;
  for (let i = 1; i < driven.length; i++) {
    const km = distanceKm(driven[i - 1], driven[i]);
    const hours = (driven[i].time - driven[i - 1].time) / 3_600_000;
    totalKm += km;
    if (hours > 0 && (km * 1000) / (hours * 3600) >= MOVING_MPS) {
      movingKm += km;
      movingHours += hours;
    }
  }
  const missedKm = missedStart(usable, driven, parked);
  // Of a short drive, most can be missing.
  if (totalKm + missedKm < MIN_TRIP_KM) return 'short';

  return {
    startedAt: driven[0].time,
    endedAt: driven[driven.length - 1].time,
    distanceKm: totalKm + missedKm,
    averageMovingKmh: movingHours > 0 ? movingKm / movingHours : 0,
    ...(missedKm && { missedKm }),
  };
}
