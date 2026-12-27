import { estimate, type FillUp, type FuelHistory, type Trip } from 'fuel-engine';
import { readingBefore } from '../db/rules';

/**
 * The fuel and range once this fill-up is saved, or null while the level stays unknown. The engine
 * works it out from the whole history, as scaling the rounded range is far off with little fuel.
 */
export function fillPreview(history: FuelHistory, fillUp: FillUp, levelBefore?: number) {
  const { levelReadings } = history;
  const { fuel } = estimate({
    ...history,
    fillUps: [...history.fillUps, fillUp],
    levelReadings:
      levelBefore === undefined
        ? levelReadings
        : [...levelReadings, readingBefore(fillUp, levelBefore)],
  });
  return fuel && { litres: fuel.litres, rangeKm: fuel.rangeKm };
}

/** The part of a trip driven by then, assuming a constant speed. */
const driven = (trip: Trip, time: number): Trip =>
  trip.endedAt <= time
    ? trip
    : {
        ...trip,
        endedAt: time,
        distanceKm:
          (trip.distanceKm * (time - trip.startedAt)) / (trip.endedAt - trip.startedAt),
      };

/** The litres the estimate had at a moment, or null where the level wasn't known yet. */
export function litresAt(history: FuelHistory, time: number) {
  const earlier = <T extends { time: number }>(entries: readonly T[]) =>
    entries.filter((entry) => entry.time < time);
  const { fuel } = estimate({
    car: history.car,
    trips: history.trips.filter((trip) => trip.startedAt < time).map((trip) => driven(trip, time)),
    fillUps: earlier(history.fillUps),
    odometerReadings: earlier(history.odometerReadings),
    levelReadings: earlier(history.levelReadings),
  });
  return fuel?.litres ?? null;
}
