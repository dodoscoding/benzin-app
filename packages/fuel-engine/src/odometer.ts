import { EXCESS_KM, EXCESS_SHARE, HIGHWAY_KMH, ROUNDING_KM } from './constants';
import { cityMix, kmBetween } from './trip';
import type { OdometerReading, Trip } from './types';

/** An odometer reading compared with the one before it. */
export type OdometerCheck = {
  time: number;
  otherCar: boolean; // the trips are too long to all be in this car
  missing: Trip[]; // missing km as trips that last from the previous reading to this one
};

/** Compares each two consecutive readings with the trips recorded between them. */
export function checkOdometer(
  readings: readonly OdometerReading[],
  trips: readonly Trip[],
): OdometerCheck[] {
  // The odometer never goes down, so of readings at the same moment only the highest counts.
  const sorted = [...readings]
    .sort((a, b) => a.time - b.time || a.km - b.km)
    .filter((reading, i, all) => reading.time !== all[i + 1]?.time);
  return sorted.slice(1).map((reading, i) => {
    const previous = sorted[i];
    const recorded: Trip[] = [];
    for (const trip of trips) {
      const distanceKm = trip.notMyCar ? 0 : kmBetween(trip, previous.time, reading.time);
      // Most trips are of another time, and there may be years of them.
      if (distanceKm !== 0) recorded.push({ ...trip, distanceKm });
    }
    const recordedKm = recorded.reduce((km, trip) => km + trip.distanceKm, 0);
    const missingKm = reading.km - previous.km - recordedKm;
    if (missingKm <= 0) {
      const allowedKm = Math.max(EXCESS_KM, recordedKm * EXCESS_SHARE);
      return { time: reading.time, otherCar: -missingKm > allowedKm + ROUNDING_KM, missing: [] };
    }

    const mix = cityMix(recorded);
    const spread = { startedAt: previous.time, endedAt: reading.time, notMyCar: false };
    return {
      time: reading.time,
      otherCar: false,
      missing: [
        { ...spread, distanceKm: missingKm * mix, averageMovingKmh: 0 },
        { ...spread, distanceKm: missingKm * (1 - mix), averageMovingKmh: HIGHWAY_KMH },
      ],
    };
  });
}
