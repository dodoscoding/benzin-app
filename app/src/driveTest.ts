import { AppState } from 'react-native';
import { detectPlaces } from './places/store';
import { nearestKnownStation } from './places/stationLookup';
import { followCarQuestions } from './tracking/carQuestion';
import { stationNotifier } from './stations/notifications';
import { createStationQuestions, withStationQuestions } from './stations/stationQuestions';
import { onPausedChanged } from './tracking/pause';
import { TripRecorder } from './tracking/recorder';
import { markWidgetSent, tripStore } from './tracking/store';
import { note } from './tracking/trackingLog';
import { followAskedDrives } from './tracking/askedDrive';
import { CarStay } from './tracking/carStay';
import { checkVehicle, connectionToCar, startVehicleChecks } from './tracking/autoVehicle';
import {
  keepAwake,
  onHeartbeat,
  onPosition,
  onLocationProblemChanged,
  onTrackingWake,
  prepareTracking,
} from './tracking/tracker';
import { driven } from './reports/watch';
import { bridge, currentRoute, onRouteChanged } from './tracking/routeSource';
import { cars, fleet, setRouteReader } from './db/fleet';
import { loadHistory, readHistory, subscribe } from './db/history';
import { snapshot } from './widget/snapshot';
import { startPlace } from './widget/startPlace';
import { savedFinish } from './garage/GarageScreen';
import { onSceneChanged } from './screens/savedScene';
import { startAutoScene } from './weather/autoScene';
import { onArtwork } from './widget/artwork';
import { currentWarning, keepWarning } from './widget/warning';
import { currentLanguage, type Language, locale, onLanguageChanged } from './i18n';

const listeners = new Set<() => void>();

export function onTripsChanged(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const clock = (ms: number) =>
  new Date(ms).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });

export const stationQuestions = createStationQuestions(nearestKnownStation, stationNotifier);

let lastActive: number | undefined;
let sentLanguage: Language | undefined;
/** While only the trip in progress changes, the widgets are redrawn this often at most. */
const TRIP_UPDATE_MS = 10 * 60_000;
type Sent = {
  signature: string;
  photo: string;
  /** What it showed then apart from the trip in progress. */
  finished: string;
  /** When the widgets were last redrawn, and whether they have yet to show what came after. */
  redrawnAt: number;
  behind: boolean;
};
const sent = new Map<number, Sent>();
/**
 * Leaves what the widgets and the drive card of widget-extension show, for every car.
 *
 * iOS only redraws widgets so many times a day, so new points of a trip in progress go out marked
 * `quiet` for a while: the drive card shows them, but the widgets wait. They need no timer to catch
 * up later: the end of the trip is a change too.
 */
function publishWidget() {
  if (!bridge) return;
  try {
    // For the few texts that the widgets make themselves, such as those without a car.
    if (sentLanguage !== currentLanguage()) {
      sentLanguage = currentLanguage();
      bridge.language?.(sentLanguage);
    }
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
      const data = snapshot(history, savedFinish(id), warning, startPlace);
      const previous = sent.get(id);
      const signature = JSON.stringify({ ...data, photo: '', catalog });
      const newPhoto = !!data.photo && previous?.photo !== data.artKey;
      const finished = JSON.stringify([
        { ...history, trips: history?.trips.filter((trip) => trip.id !== null) },
        data.artKey,
        data.scene,
        data.roads,
        data.sky,
        warning,
        catalog,
        currentLanguage(),
      ]);
      const now = Date.now();
      // A clock that was moved back doesn't count as too soon.
      const soon =
        !!previous && now >= previous.redrawnAt && now - previous.redrawnAt < TRIP_UPDATE_MS;
      const quiet = soon && !newPhoto && previous.finished === finished;
      if (previous?.signature === signature && !newPhoto && (quiet || !previous.behind)) continue;
      if (!newPhoto) data.photo = '';
      bridge.publish(
        JSON.stringify({ ...data, vehicle: String(id), catalog, ...(quiet && { quiet: 'yes' }) }),
      );
      sent.set(id, {
        signature,
        finished,
        redrawnAt: quiet ? previous.redrawnAt : now,
        behind: quiet,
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
const askAboutCar = followCarQuestions();
const recorder = new TripRecorder(withStationQuestions(tripStore, stationQuestions), () => {
  askAboutCar();
  detectPlaces();
  if (sent.size) markWidgetSent(Date.now());
  listeners.forEach((listener) => listener());
}, () => connectionToCar() === 'same');
const stay = new CarStay(recorder, connectionToCar, keepAwake);

export const prepareDriveTest = () => {
  note(AppState.currentState === 'background' ? 'woken' : 'opened');
  setRouteReader(currentRoute);
  subscribe(publishWidget);
  onArtwork(publishWidget);
  onSceneChanged(publishWidget);
  onLocationProblemChanged(publishWidget);
  onPausedChanged(publishWidget);
  onLanguageChanged(publishWidget);
  publishWidget();
  onTrackingWake(() => {
    checkVehicle();
    stay.check();
  });
  onPosition(driven);
  startVehicleChecks();
  // After the checks above, so that a late connection has its drive by now.
  onRouteChanged(() => stay.check(true));
  onHeartbeat(() => stay.check(true));
  startAutoScene();
  detectPlaces();
  const prepared = prepareTracking(recorder);
  followAskedDrives();
  // The car may be standing with the phone in it, as after iOS had ended the app.
  void prepared.then(
    () => stay.check(true),
    () => {},
  );
  return prepared;
};
