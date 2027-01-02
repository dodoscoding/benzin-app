import type { FillUp, FuelHistory, LevelReading, OdometerReading, Trip } from 'fuel-engine';
import type { EndNames } from '../places/names';
import type { Drive } from '../screens/trips';
import type { RoutePoint } from '../tracking/trip';
import {
  readingBefore,
  type FillUpProblem,
  type LevelProblem,
  type OdometerProblem,
  type SavedCar,
} from '../db/rules';

/** The trip in progress has no id until it finishes. */
export type RecordedTrip = Trip & {
  id: number | null;
  /** The estimated part of the distance, driven before the recording began. */
  missedKm?: number;
};

/** Everything entered or recorded for the car, with trips that can be told apart. */
export type CarHistory = Omit<FuelHistory, 'car' | 'trips' | 'fillUps'> & {
  car: SavedCar;
  trips: readonly RecordedTrip[];
  /** The previews' fill-ups have no id, so they can't be changed. */
  fillUps: readonly (FillUp & { id?: number })[];
};

/** Why an entry was refused. */
export type EntryProblem = FillUpProblem | OdometerProblem | 'noCar';

/**
 * Where the screens get the history and send changes to it. The estimate is always recalculated
 * from what `read` returns, so a source only keeps records and never a fuel level. Adding
 * returns why the entry was refused, or null when it was saved.
 */
export interface HistorySource {
  /** Must return the same object until something changes. */
  read: () => CarHistory;
  /** Calls the listener after every change, also when the tracker saves a trip. Returns a function that stops this. */
  subscribe: (listener: () => void) => () => void;
  /** `levelBefore` is a level the driver read off the gauge just before it, saved with it. */
  addFillUp: (fillUp: FillUp, levelBefore?: number) => EntryProblem | LevelProblem | null;
  addOdometerReading: (reading: OdometerReading) => EntryProblem | null;
  addLevelReading: (reading: LevelReading) => LevelProblem | 'noCar' | null;
  setNotMyCar: (tripId: number, notMyCar: boolean) => void;
  /** Without these two, fill-ups can't be edited. */
  changeFillUp?: (id: number, fillUp: FillUp) => EntryProblem | 'notFound' | null;
  removeFillUp?: (id: number) => void;
  /** Where a trip went, in order. Without it, or when nothing was kept, no route is drawn. */
  readRoute?: ReadRoute;
  /** The trips whose car isn't known, the last first. */
  unknownTrips?: () => Drive[];
  /** Adds the names of the driver's own places, such as home. Without it, trips go by their towns. */
  withPlaces?: <T extends { startedAt: number }>(trips: readonly T[]) => (T & EndNames)[];
}

export type ReadRoute = (trip: {
  id: number | null;
  startedAt: number;
  endedAt: number;
}) => RoutePoint[];

/** For the previews: keeps the history in memory only, and leaves checking entries to the form. */
export function memorySource(initial: CarHistory, readRoute?: ReadRoute): HistorySource {
  let history = initial;
  const listeners = new Set<() => void>();
  const change = (changed: Partial<CarHistory>) => {
    history = { ...history, ...changed };
    listeners.forEach((listener) => listener());
  };
  return {
    readRoute,
    read: () => history,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    addFillUp(fillUp, levelBefore) {
      change({
        fillUps: [...history.fillUps, fillUp],
        ...(levelBefore !== undefined && {
          levelReadings: [...history.levelReadings, readingBefore(fillUp, levelBefore)],
        }),
      });
      return null;
    },
    addOdometerReading(reading) {
      change({ odometerReadings: [...history.odometerReadings, reading] });
      return null;
    },
    addLevelReading(reading) {
      change({ levelReadings: [...history.levelReadings, reading] });
      return null;
    },
    setNotMyCar: (tripId, notMyCar) =>
      change({
        trips: history.trips.map((trip) => (trip.id === tripId ? { ...trip, notMyCar } : trip)),
      }),
  };
}
