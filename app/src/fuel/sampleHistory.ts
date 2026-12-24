import { sampleTrips } from '../screens/sampleTrips';
import type { CarHistory } from './historySource';

export type Sample = 'normal' | 'low' | 'full' | 'new';

function daysAgo(days: number) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.setHours(0, 0, 0, 0);
}

/** A made-up history for the preview. Only what a driver would enter; every result is calculated. */
export function sampleHistory(sample: Sample): CarHistory {
  const car = { name: 'C 200', bodyType: 'sedan', tankLitres: 50, averageConsumption: 7.2 } as const;
  if (sample === 'new') {
    return { car, trips: [], fillUps: [], odometerReadings: [], levelReadings: [] };
  }

  const now = Date.now();
  const trips = sampleTrips()
    .filter((trip) => trip.endedAt <= now)
    .map(({ id, startedAt, endedAt, distanceKm, averageMovingKmh }) => ({
      id,
      startedAt,
      endedAt,
      distanceKm,
      averageMovingKmh,
      notMyCar: false,
    }));
  const history: CarHistory = {
    car,
    trips,
    fillUps: [
      { time: daysAgo(25), litres: 20, full: false },
      { time: daysAgo(16), litres: 38.5, full: true },
      { time: daysAgo(4), litres: 41.2, full: true },
    ],
    // The km before the first sample trip, so that the last full tank has a distance to learn from.
    odometerReadings: [
      { time: daysAgo(16), km: 47589 },
      { time: daysAgo(4), km: 48149 },
      { time: daysAgo(2), km: 48210 },
    ],
    levelReadings: [],
  };
  if (sample === 'low') {
    return {
      ...history,
      fillUps: history.fillUps.slice(0, 2),
      levelReadings: [{ time: daysAgo(4), level: 0.43 }],
    };
  }
  if (sample === 'full') {
    const lastArrival = Math.max(...trips.map((trip) => trip.endedAt));
    return {
      ...history,
      fillUps: [...history.fillUps, { time: lastArrival, litres: 16.2, full: true }],
    };
  }
  return history;
}
