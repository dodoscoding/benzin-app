import type { FillUp, FuelHistory, OdometerReading, Trip } from 'fuel-engine';

export type RecordedTrip = Trip & { id: number };

/** Everything entered or recorded for the car, with trips that can be told apart. */
export type CarHistory = Omit<FuelHistory, 'trips'> & { trips: readonly RecordedTrip[] };

/**
 * Where the screens get the history and send changes to it. The estimate is always recalculated
 * from what `read` returns, so a source only keeps records and never a fuel level. Entries are
 * checked by the form (`parseEntry`) before they get here.
 */
export interface HistorySource {
  /** Must return the same object until something changes. */
  read: () => CarHistory;
  /** Calls the listener after every change, also when the tracker saves a trip. Returns a function that stops this. */
  subscribe: (listener: () => void) => () => void;
  addFillUp: (fillUp: FillUp) => void;
  addOdometerReading: (reading: OdometerReading) => void;
  setNotMyCar: (tripId: number, notMyCar: boolean) => void;
}

/** Keeps the history in memory only: changes are lost when the app closes. For use until #11. */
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
    addFillUp: (fillUp) => change({ fillUps: [...history.fillUps, fillUp] }),
    addOdometerReading: (reading) =>
      change({ odometerReadings: [...history.odometerReadings, reading] }),
    setNotMyCar: (tripId, notMyCar) =>
      change({
        trips: history.trips.map((trip) => (trip.id === tripId ? { ...trip, notMyCar } : trip)),
      }),
  };
}
