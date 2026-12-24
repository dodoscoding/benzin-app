import { nearestStation } from './stations/nearestStation';
import { stationNotifier } from './stations/notifications';
import { createStationQuestions, withStationQuestions } from './stations/stationQuestions';
import { TripRecorder } from './tracking/recorder';
import { listTrips, markWidgetSent, tripStore } from './tracking/store';
import { prepareTracking } from './tracking/tracker';
import FuelWidget from './widget/FuelWidget';

const listeners = new Set<() => void>();

export function onTripsChanged(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const clock = (ms: number) =>
  new Date(ms).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });

export const stationQuestions = createStationQuestions(nearestStation, stationNotifier);

const recorder = new TripRecorder(withStationQuestions(tripStore, stationQuestions), () => {
  const trips = listTrips();
  const now = Date.now();
  FuelWidget.updateSnapshot({
    trips: trips.length,
    lastKm: trips[0].distanceKm.toFixed(1),
    sentAt: clock(now),
  });
  markWidgetSent(now);
  listeners.forEach((listener) => listener());
});

export const prepareDriveTest = () => prepareTracking(recorder);
