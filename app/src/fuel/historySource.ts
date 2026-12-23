import type { FillUp, FuelHistory, OdometerReading, Trip } from 'fuel-engine';
import type { FillUpProblem, OdometerProblem, SavedCar } from '../db/rules';

/** The trip in progress has no id until it finishes. */
export type RecordedTrip = Trip & { id: number | null };

/** Everything entered or recorded for the car, with trips that can be told apart. */
export type CarHistory = Omit<FuelHistory, 'car' | 'trips'> & {
  car: SavedCar;
  trips: readonly RecordedTrip[];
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
  addFillUp: (fillUp: FillUp) => EntryProblem | null;
  addOdometerReading: (reading: OdometerReading) => EntryProblem | null;
  setNotMyCar: (tripId: number, notMyCar: boolean) => void;
}

/** For the previews: keeps the history in memory only, and leaves checking entries to the form. */
export function memorySource(initial: CarHistory): HistorySource {
  let history = initial;
  const listeners = new Set<() => void>();
  const change = (changed: Partial<CarHistory>) => {
    history = { ...history, ...changed };
    listeners.forEach((listener) => listener());
  };
  return {
    read: () => history,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    addFillUp(fillUp) {
      change({ fillUps: [...history.fillUps, fillUp] });
      return null;
    },
    addOdometerReading(reading) {
      change({ odometerReadings: [...history.odometerReadings, reading] });
      return null;
    },
    setNotMyCar: (tripId, notMyCar) =>
      change({
        trips: history.trips.map((trip) => (trip.id === tripId ? { ...trip, notMyCar } : trip)),
      }),
  };
}
