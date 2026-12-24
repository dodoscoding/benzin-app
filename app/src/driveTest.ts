import { nearestStation } from './stations/nearestStation';
import { stationNotifier } from './stations/notifications';
import { createStationQuestions, withStationQuestions } from './stations/stationQuestions';
import { TripRecorder } from './tracking/recorder';
import { markWidgetSent, tripStore } from './tracking/store';
import { prepareTracking } from './tracking/tracker';
import { NativeModules } from 'react-native';
import { readHistory, subscribe } from './db/history';
import { snapshot } from './widget/snapshot';
import { savedFinish } from './garage/GarageScreen';
import { onArtwork } from './widget/artwork';
import FuelWidget from './widget/FuelWidget';

const listeners = new Set<() => void>();

export function onTripsChanged(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const clock = (ms: number) =>
  new Date(ms).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });

export const stationQuestions = createStationQuestions(nearestStation, stationNotifier);

let sentPhoto = '';
let published = '';
function publishWidget() {
  try {
    const data = snapshot(readHistory(), savedFinish());
    const signature = JSON.stringify({ ...data, photo: !!data.photo });
    if (signature === published) return;
    if (NativeModules.FuelBridge && sentPhoto === data.artKey) data.photo = '';
    const encoded = JSON.stringify(data);

    if (NativeModules.FuelBridge) NativeModules.FuelBridge.publish(encoded);
    else FuelWidget.updateSnapshot(data);
    sentPhoto = data.photo ? data.artKey : data.artKey === sentPhoto ? sentPhoto : '';
    published = signature;
  } catch (error) {
    console.warn('Widget update failed', error);
  }
}
const recorder = new TripRecorder(withStationQuestions(tripStore, stationQuestions), () => {
  if (published) markWidgetSent(Date.now());
  listeners.forEach((listener) => listener());
});

export const prepareDriveTest = () => {
  subscribe(publishWidget);
  onArtwork(publishWidget);
  publishWidget();
  return prepareTracking(recorder);
};
