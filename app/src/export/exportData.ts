import { loadHistory } from '../db/history';
import { dueDates } from '../due/store';
import { db } from '../db/database';
import type { SavedTrip } from '../tracking/store';
import type { TripPoint } from '../tracking/trip';

/** Change it when a reader of the old files would misread the new ones. */
const FORMAT_VERSION = 2;

/** A point of the trip in progress has no trip yet. */
type ExportedPoint = Omit<TripPoint, 'id'> & { tripId: number | null };

type ExportedTrip = Omit<SavedTrip, 'widgetSentAt'>;

/**
 * What the export file holds, or null before a car is saved. Every car is in it, also the removed
 * ones, whose history stays on the phone. The fuel engine can be run on each car as it is. Every
 * field is named here, so that a column added later can't leak into a file: without locations no
 * coordinate may be anywhere in it. Station questions and paired sound systems are never read.
 */
export function exportData(withLocations: boolean) {
  const saved = db.getAllSync<{ id: number; archived: number }>(
    'SELECT id, archived FROM car ORDER BY id',
  );
  if (saved.length === 0) return null;
  return {
    formatVersion: FORMAT_VERSION,
    exportedAt: Date.now(),
    cars: saved.map(({ id, archived }) => exportCar(id, Boolean(archived))),
    /** Trips the driver has not said the car of yet. */
    tripsWithoutCar: db.getAllSync<ExportedTrip>(
      `SELECT id, startedAt, endedAt, distanceKm, averageMovingKmh
       FROM trip WHERE carId=0 ORDER BY startedAt`,
    ),
    ...(withLocations && {
      points: db.getAllSync<ExportedPoint>(
        `SELECT tripId, time, latitude, longitude, accuracy, speed
         FROM trip_point ORDER BY time`,
      ),
    }),
  };
}

function exportCar(carId: number, removed: boolean) {
  const history = loadHistory(carId, true)!;
  const { name, bodyType, tankLitres, averageConsumption } = history.car;
  return {
    id: carId,
    removed,
    car: { name, bodyType, tankLitres, averageConsumption },
    trips: history.trips.map(
      ({ id, startedAt, endedAt, distanceKm, averageMovingKmh, notMyCar, stops }) => ({
        id,
        startedAt,
        endedAt,
        distanceKm,
        averageMovingKmh,
        notMyCar,
        inProgress: id === null,
        // Without them the engine would spread the driving over the standing too. Times only, no place.
        ...(stops && { stops: stops.map(({ from, until }) => ({ from, until })) }),
      }),
    ),
    fillUps: history.fillUps.map(({ time, litres, full }) => ({ time, litres, full })),
    odometerReadings: history.odometerReadings.map(({ time, km }) => ({ time, km })),
    levelReadings: history.levelReadings.map(({ time, level }) => ({ time, level })),
    dueDates: dueDates()
      .filter((due) => due.carId === carId)
      .map(({ kind, day, daysBefore }) => ({ kind, day, daysBefore })),
  };
}
