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
/** A point of a drawn route. Made-up routes have no speeds. */
export type RoutePoint = Position & Partial<Pick<TripPoint, 'speed'>>;

export function distanceKm(a: Position, b: Position): number {
  const dLat = radians(b.latitude - a.latitude);
  const dLon = radians(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export const isAccurate = (p: TripPoint) => p.accuracy >= 0 && p.accuracy <= MAX_ACCURACY_M;

/** Tells a car trip from a walk. */
export const hasDriving = (points: TripPoint[]) =>
  points.filter((p) => p.speed >= DRIVING_MPS).length >= MIN_DRIVING_POINTS;

/** Longer gaps say more about the phone than about the car, such as a bus ride without it. */
const MAX_MISSED_KM = 2;

/**
 * Adds the way from where the car was parked to the first point. iOS wakes the app only some hundred
 * metres into a drive. It is a straight line, so it is never too long for the way that was driven.
 * Nothing is added when the points begin before the driving, as with a walk to the car: then the
 * start was recorded.
 */
export function withMissedStart(trip: Trip, points: TripPoint[], parked: Position | null): Trip {
  const first = points.filter(isAccurate).reduce<TripPoint | null>(
    (earliest, p) => (earliest && earliest.time <= p.time ? earliest : p),
    null,
  );
  if (!parked || !first || first.time !== trip.startedAt) return trip;
  const missedKm = distanceKm(parked, first);
  if (missedKm > MAX_MISSED_KM) return trip;
  return { ...trip, distanceKm: trip.distanceKm + missedKm, missedKm };
}

/** Why points make no trip: too inaccurate, never at driving speed, or too short. */
export type TripProblem = 'inaccurate' | 'slow' | 'short';

/** Turns recorded points into a car trip, or null when they are not one. */
export function summariseTrip(points: TripPoint[]): Trip | null {
  const result = judgeTrip(points);
  return typeof result === 'string' ? null : result;
}

export function judgeTrip(points: TripPoint[]): Trip | TripProblem {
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
  if (totalKm < MIN_TRIP_KM) return 'short';

  return {
    startedAt: driven[0].time,
    endedAt: driven[driven.length - 1].time,
    distanceKm: totalKm,
    averageMovingKmh: movingHours > 0 ? movingKm / movingHours : 0,
  };
}
