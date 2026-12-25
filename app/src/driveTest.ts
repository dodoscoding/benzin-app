import { TripRecorder } from './tracking/recorder';
import { markWidgetSent, tripStore } from './tracking/store';
import { prepareTracking } from './tracking/tracker';
import { publish } from './widget/publish';

const listeners = new Set<() => void>();

export function onTripsChanged(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const clock = (ms: number) =>
  new Date(ms).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });

let lastUpdate = 0;
const recorder = new TripRecorder(
  {
    ...tripStore,
    addPoint(point) {
      tripStore.addPoint(point);
      if (Date.now() - lastUpdate > 30000) {
        lastUpdate = Date.now();
        try {
          publish();
        } catch (error) {
          console.warn(error);
        }
      }
    },
  },
  () => {
    try {
      publish();
      markWidgetSent(Date.now());
    } catch (error) {
      console.warn(error);
    }
    listeners.forEach((listener) => listener());
  },
);

export const prepareDriveTest = () => prepareTracking(recorder);
