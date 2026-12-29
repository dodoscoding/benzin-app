import type { Drive } from './trips';

// Calendar days and departure times match the approved prototype.
export function sampleTrips(): Drive[] {
  const now = new Date();
  function drive(
    id: number,
    daysAgo: number,
    hour: number,
    minute: number,
    duration: number,
    distanceKm: number,
    averageMovingKmh: number,
    fuelLitres: number,
  ): Drive {
    const start = new Date(now);
    start.setDate(start.getDate() - daysAgo);
    start.setHours(hour, minute, 0, 0);
    return {
      id,
      startedAt: start.getTime(),
      endedAt: start.getTime() + duration * 60000,
      distanceKm,
      averageMovingKmh,
      fuelLitres,
      excluded: false,
    };
  }
  return [
    drive(1, 0, 8, 12, 34, 18.4, 36, 1.55),
    drive(2, 1, 17, 20, 45, 62.8, 84, 3.77),
    drive(3, 2, 14, 2, 37, 48.3, 79, 2.9),
    drive(4, 2, 10, 15, 53, 31.7, 40, 2.66),
    drive(5, 3, 18, 20, 64, 36.4, 39, 3.06),
    drive(6, 4, 19, 5, 43, 24.6, 38, 2.07),
  ];
}

const towns = {
  lefkosa: [35.178, 33.36],
  girne: [35.334, 33.318],
  magusa: [35.124, 33.938],
  gecitkale: [35.234, 33.728],
  gonyeli: [35.214, 33.306],
  guzelyurt: [35.199, 32.992],
  lefke: [35.113, 32.85],
};
const between: Record<number, [keyof typeof towns, keyof typeof towns]> = {
  1: ['lefkosa', 'girne'],
  2: ['girne', 'magusa'],
  3: ['gecitkale', 'gonyeli'],
  4: ['magusa', 'gecitkale'],
  5: ['guzelyurt', 'lefkosa'],
  6: ['lefke', 'guzelyurt'],
};

/** A made-up road for a sample trip, between two real towns. */
export function sampleRoute({ id }: { id: number | null }) {
  const ends = between[id ?? 0];
  if (!ends) return [];
  const [[south, west], [north, east]] = ends.map((town) => towns[town]);
  return Array.from({ length: 90 }, (_, i) => {
    const done = i / 89;
    // Winding on the way, and at the towns on both ends.
    const aside =
      0.13 * Math.sin(Math.PI * done) * Math.sin(5 * done + id!) +
      0.02 * Math.sin(23 * done) * Math.sin(Math.PI * done);
    return {
      latitude: south + (north - south) * done + (east - west) * aside,
      longitude: west + (east - west) * done - (north - south) * aside,
      // Slow in the towns, fast between them.
      speed: 6 + 22 * Math.sin(Math.PI * done) ** 0.7,
    };
  });
}
