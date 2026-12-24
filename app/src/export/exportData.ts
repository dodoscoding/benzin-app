import { readHistory } from '../db/history';
import { db } from '../db/database';
import type { TripPoint } from '../tracking/trip';

/** Change it when a reader of the old files would misread the new ones. */
const FORMAT_VERSION = 1;

/** A point of the trip in progress has no trip yet. */
type ExportedPoint = Omit<TripPoint, 'id'> & { tripId: number | null };

/**
 * What the export file holds, or null before a car is saved. The fuel engine can be run on it as
 * it is. Every field is named here, so that a column added later can't leak into a file: without
 * locations no coordinate may be anywhere in it. Station questions are never read.
 */
export function exportData(withLocations: boolean) {
  const history = readHistory();
  if (!history) return null;
  const { name, bodyType, tankLitres, averageConsumption } = history.car;
  return {
    formatVersion: FORMAT_VERSION,
    exportedAt: Date.now(),
    car: { name, bodyType, tankLitres, averageConsumption },
    trips: history.trips.map(
      ({ id, startedAt, endedAt, distanceKm, averageMovingKmh, notMyCar }) => ({
        id,
        startedAt,
        endedAt,
        distanceKm,
        averageMovingKmh,
        notMyCar,
        inProgress: id === null,
      }),
    ),
    fillUps: history.fillUps.map(({ time, litres, full }) => ({ time, litres, full })),
    odometerReadings: history.odometerReadings.map(({ time, km }) => ({ time, km })),
    levelReadings: history.levelReadings.map(({ time, level }) => ({ time, level })),
    ...(withLocations && {
      points: db.getAllSync<ExportedPoint>(
        `SELECT tripId, time, latitude, longitude, accuracy, speed
         FROM trip_point ORDER BY time`,
      ),
    }),
  };
}
