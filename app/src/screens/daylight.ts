import type { Position } from '../tracking/trip';

/** Cyprus, for a trip without a route. */
const HOME = { latitude: 35.1, longitude: 33.4 };
const radians = Math.PI / 180;

/** How high the sun stands, in degrees, negative below the horizon, and whether it is still rising. */
export function sunAt(time: number, { latitude, longitude }: Position = HOME) {
  // The Astronomical Almanac's short formula, good to a fraction of a degree. Days since 2000.
  const days = time / 86_400_000 - 10_957.5;
  const anomaly = (357.529 + 0.98560028 * days) * radians;
  const along =
    (280.459 + 0.98564736 * days + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) *
    radians;
  const tilt = 23.44 * radians;
  const ascension = Math.atan2(Math.cos(tilt) * Math.sin(along), Math.cos(along));
  const declination = Math.asin(Math.sin(tilt) * Math.sin(along));
  const turned = ((18.697374558 + 24.06570982441908 * days) * 15 + longitude) * radians;
  const hour = turned - ascension;
  const height = Math.asin(
    Math.sin(latitude * radians) * Math.sin(declination) +
      Math.cos(latitude * radians) * Math.cos(declination) * Math.cos(hour),
  );
  return { height: height / radians, rising: Math.sin(hour) < 0 };
}

export type Light = 'night' | 'sunrise' | 'morning' | 'day' | 'afternoon' | 'sunset';

/** What the sky looked like where and when a trip began. */
export function lightAt(time: number, place?: Position): Light {
  const { height, rising } = sunAt(time, place);
  if (height < -7) return 'night';
  if (height < 7) return rising ? 'sunrise' : 'sunset';
  if (height < 25) return rising ? 'morning' : 'afternoon';
  return 'day';
}

/** From the top of the sky to the horizon. White is readable on each of them. */
export const skies: Record<Light | 'muted', readonly [string, string, string]> = {
  night: ['#0a0f2b', '#1a2150', '#3a3a78'],
  sunrise: ['#26407f', '#74519a', '#b0525f'],
  morning: ['#0d4a8c', '#1a67a8', '#27758f'],
  day: ['#0a5196', '#0b69ad', '#127588'],
  afternoon: ['#1d4c8c', '#5a5c9e', '#a3593f'],
  sunset: ['#35276a', '#8c2f68', '#b84a2f'],
  // A trip with another car.
  muted: ['#343c48', '#434c5a', '#525c6a'],
};

/** Where the sun or the moon stands on a card, from 0 to 1 of its width and of its sky. */
export function discAt(light: Light) {
  const places = {
    sunrise: [0.16, 0.86],
    morning: [0.28, 0.5],
    day: [0.5, 0.2],
    afternoon: [0.74, 0.5],
    sunset: [0.86, 0.86],
    night: [0.84, 0.3],
  } as const;
  const [x, y] = places[light];
  return { x, y };
}

/** Stars that stay where they are for one trip: x and y from 0 to 1, and their size. */
export function starsFor(seed: number, count = 26) {
  let state = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  const next = () => (state = (state * 48271) % 2147483647) / 2147483647;
  next();
  return Array.from({ length: count }, () => ({ x: next(), y: next(), size: 0.6 + next() * 0.9 }));
}
