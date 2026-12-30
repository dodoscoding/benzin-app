import { AppState } from 'react-native';
import { audioRoute, bindings, fleet, selectCar, resolvePendingDrive } from '../db/fleet';
import { subscribe } from '../db/changes';
import type { Connection } from './carStay';
import { bridge, onRouteChanged } from './routeSource';

let listener: ((id: number | undefined) => void) | undefined;
let last: string | undefined;
let connected: number | undefined;
let started = false;

/** Which car's sound system is connected, against the car of the drive in progress. */
export function connectionToCar(): Connection {
  const uid = audioRoute()?.uid;
  const car = uid ? bindings().find((b) => b.uid === uid)?.carId : undefined;
  if (car === undefined) return 'none';
  return car === fleet().riding ? 'same' : 'other';
}

/** The car that an automation in Shortcuts named, for the drive that begins now. */
let named: { id: number; until: number } | undefined;
const NAMED_MS = 120_000;
export function nameVehicle(id: number) {
  named = { id, until: Date.now() + NAMED_MS };
}

// No screen is needed. Check before the recorder pins the first point to a car.
export function checkVehicle(force = false) {
  if (!bridge) return;
  try {
    const uid = audioRoute()?.uid;
    const matched = uid ? bindings().find((b) => b.uid === uid)?.carId : undefined;
    const id = matched ?? (Number(bridge.shortcutVehicle?.()) || undefined);
    const token = id ? (uid ?? 'shortcut') + ':' + id : '';
    const changed = token !== last;
    last = token;
    connected = id;
    if (changed || force) bridge.connected(id ? String(id) : '');
    const driven = matched ?? (named && Date.now() < named.until ? named.id : undefined);
    if (driven) resolvePendingDrive(driven);
    if (!changed) return;
    if (id && AppState.currentState === 'background') bridge.activate(String(id));
    if (listener) listener(id);
    else if (id && fleet().active !== id) selectCar(id);
  } catch (error) {
    console.warn('Araç bağlantısı okunamadı', error);
  }
}

export function startVehicleChecks() {
  if (started || !bridge) return;
  started = true;
  const update = () => checkVehicle();
  const route = onRouteChanged(update);
  const state = AppState.addEventListener('change', (s) => {
    if (s === 'active') checkVehicle(true);
  });
  let saved = '';
  function sync() {
    const routes = JSON.stringify(
      Object.fromEntries(bindings().map((b) => [b.uid, String(b.carId)])),
    );
    if (routes !== saved) {
      bridge.routes(routes);
      saved = routes;
      update();
    }
  }
  const unsubscribe = subscribe(sync);
  sync();
  const timer = setInterval(() => {
    if (AppState.currentState === 'active') update();
  }, 3000);
  return () => {
    clearInterval(timer);
    unsubscribe();
    route?.remove();
    state.remove();
    last = undefined;
    connected = undefined;
    started = false;
  };
}

export function observeVehicle(onChange: (id: number | undefined) => void) {
  listener = onChange;
  if (connected) onChange(connected);
  return () => {
    if (listener === onChange) listener = undefined;
  };
}
