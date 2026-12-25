import { nearestStation } from './stations/nearestStation';
import { stationNotifier } from './stations/notifications';
import { createStationQuestions, withStationQuestions } from './stations/stationQuestions';
import { TripRecorder } from './tracking/recorder';
import { markWidgetSent, tripStore } from './tracking/store';
import { checkVehicle, startVehicleChecks } from './tracking/autoVehicle';
import { onLocationProblemChanged, onTrackingWake, prepareTracking } from './tracking/tracker';
import { bridge, currentRoute } from './tracking/routeSource';
import { cars, fleet, setRouteReader } from './db/fleet';
import { loadHistory, readHistory, subscribe } from './db/history';
import { snapshot } from './widget/snapshot';
import { savedFinish } from './garage/GarageScreen';
import { onArtwork } from './widget/artwork';
import { currentWarning, keepWarning } from './widget/warning';

const listeners = new Set<() => void>();

export function onTripsChanged(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const clock = (ms: number) =>
  new Date(ms).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });

export const stationQuestions = createStationQuestions(nearestStation, stationNotifier);

let lastActive: number | undefined;
const sent = new Map<number, { signature: string; photo: string }>();
/** Leaves what the widgets and the drive card of widget-extension show, for every car. */
function publishWidget() {
  if (!bridge) return;
  try {
    const active = fleet().active;
    const vehicles = cars();
    const catalog = JSON.stringify(vehicles.map((car) => ({ id: String(car.id), name: car.name })));
    for (const id of sent.keys()) {
      if (!vehicles.some((v) => v.id === id)) sent.delete(id);
    }
    if (!vehicles.length) {
      bridge.emptyGarage();
      keepWarning(undefined);
      lastActive = undefined;
      return;
    }
    const warning = currentWarning();
    for (const { id } of vehicles) {
      const history = id === active ? readHistory() : loadHistory(id);
      const data = snapshot(history, savedFinish(id), warning);
      const previous = sent.get(id);
      const signature = JSON.stringify({ ...data, photo: '', catalog });
      const newPhoto = !!data.photo && previous?.photo !== data.artKey;
      if (previous?.signature === signature && !newPhoto) continue;
      if (!newPhoto) data.photo = '';
      bridge.publish(JSON.stringify({ ...data, vehicle: String(id), catalog }));
      sent.set(id, {
        signature,
        photo: newPhoto || previous?.photo === data.artKey ? data.artKey : '',
      });
    }
    keepWarning(warning);
    if (active !== lastActive && vehicles.length) {
      bridge.activate?.(String(active));
      lastActive = active;
    }
  } catch (error) {
    console.warn('Widget update failed', error);
  }
}
const recorder = new TripRecorder(withStationQuestions(tripStore, stationQuestions), () => {
  if (sent.size) markWidgetSent(Date.now());
  listeners.forEach((listener) => listener());
});

export const prepareDriveTest = () => {
  setRouteReader(currentRoute);
  subscribe(publishWidget);
  onArtwork(publishWidget);
  onLocationProblemChanged(publishWidget);
  publishWidget();
  onTrackingWake(checkVehicle);
  startVehicleChecks();
  return prepareTracking(recorder);
};
