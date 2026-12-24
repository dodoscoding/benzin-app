import { AppState, NativeModules, NativeEventEmitter } from 'react-native';
import { audioRoute, bindings, fleet, selectCar, resolvePendingDrive } from '../db/fleet';
import { subscribe } from '../db/changes';

let listener: ((id: number | undefined) => void) | undefined;
let last: string | undefined;
let connected: number | undefined;
let started = false;
const bridge = NativeModules.FuelBridge;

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
    if (matched) resolvePendingDrive(matched);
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
  const route = new NativeEventEmitter(bridge).addListener('BenzinAudioRoute', update);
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
    route.remove();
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
