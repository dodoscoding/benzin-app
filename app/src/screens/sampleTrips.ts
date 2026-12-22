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
