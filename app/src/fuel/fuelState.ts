import { estimate, tripFuel, type Estimate } from 'fuel-engine';
import type { Drive } from '../screens/trips';
import type { CarHistory } from './historySource';

/** What the screens show about the car, all calculated from its history. */
export type FuelState = {
  estimate: Estimate;
  trips: Drive[];
  /** The latest moment the estimate knows about, or null without any history. */
  updatedAt: number | null;
};

/** A history never changes: every change makes a new one. */
const states = new WeakMap<CarHistory, FuelState>();

/** Calculated once for a history, as the screens and the widgets ask for it many times. */
export function fuelState(history: CarHistory): FuelState {
  let state = states.get(history);
  if (!state) states.set(history, (state = calculate(history)));
  return state;
}

function calculate(history: CarHistory): FuelState {
  const result = estimate(history);
  const trips = history.trips.map(({ notMyCar, ...trip }) => ({
    ...trip,
    excluded: notMyCar,
    fuelLitres: tripFuel({ ...trip, notMyCar }, result.consumption),
  }));
  const times = [
    ...history.trips.filter((trip) => !trip.notMyCar).map((trip) => trip.endedAt),
    ...[...history.fillUps, ...history.odometerReadings, ...history.levelReadings].map(
      (entry) => entry.time,
    ),
  ];
  return { estimate: result, trips, updatedAt: times.length > 0 ? Math.max(...times) : null };
}
