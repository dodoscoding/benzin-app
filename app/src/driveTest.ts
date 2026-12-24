import { nearestStation } from './stations/nearestStation';
import { stationNotifier } from './stations/notifications';
import { createStationQuestions, withStationQuestions } from './stations/stationQuestions';
import { TripRecorder } from './tracking/recorder';
import { tripStore } from './tracking/store';
import { prepareTracking } from './tracking/tracker';

const listeners = new Set<() => void>();

export function onTripsChanged(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const clock = (ms: number) =>
  new Date(ms).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });

export const stationQuestions = createStationQuestions(nearestStation, stationNotifier);

// The widget hears about the trip from storage, as for every other change.
const recorder = new TripRecorder(withStationQuestions(tripStore, stationQuestions), () => {
  listeners.forEach((listener) => listener());
});

export const prepareDriveTest = () => prepareTracking(recorder);
