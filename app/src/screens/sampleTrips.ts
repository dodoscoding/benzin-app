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

/** A made-up road for a sample trip, about as long as the trip. */
export function sampleRoute({ id }: { id: number | null }) {
  const trip = sampleTrips().find((sample) => sample.id === id);
  if (!trip) return [];
  const turn = trip.id! * 1.7;
  let latitude = 35.18,
    longitude = 33.36;
  return Array.from({ length: 90 }, (_, i) => {
    const heading = turn + 1.1 * Math.sin(i / 11 + turn) + 0.7 * Math.sin(i / 4.3 + 2 * turn);
    const step = trip.distanceKm / 90 / 111;
    latitude += step * Math.sin(heading);
    longitude += (step * Math.cos(heading)) / 0.82;
    return { latitude, longitude };
  });
}
