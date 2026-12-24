import { AppState, NativeModules, NativeEventEmitter } from 'react-native';
import { audioRoute, bindings } from '../db/fleet';
import { subscribe } from '../db/changes';

// Emit once per connection. Opening another car manually is respected until reconnect.
export function observeVehicle(onChange: (id: number | undefined) => void) {
  let last: string | undefined;
  const update = () => {
    const uid = audioRoute()?.uid;
    const matched = uid ? bindings().find((b) => b.uid === uid)?.carId : undefined;
    const id = matched ?? (Number(module?.shortcutVehicle?.()) || undefined);
    const token = id ? (uid ?? 'shortcut') + ':' + id : undefined;
    if (token !== last) {
      module?.connected?.(id ? String(id) : '');
      last = token;
      onChange(id);
    }
  };
  const module = NativeModules.FuelBridge;
  const event = module?.addListener
    ? new NativeEventEmitter(module).addListener('BenzinAudioRoute', update)
    : undefined;
  const state = AppState.addEventListener('change', (s) => {
    if (s === 'active') reconnect();
  });
  function reconnect() {
    const before = last;
    update();
    if (before === last) module?.connected?.(last?.split(':').pop() ?? '');
  }
  const timer = setInterval(update, 3000);
  const unsubscribe = subscribe(update);
  reconnect();
  return () => {
    clearInterval(timer);
    event?.remove();
    state.remove();
    unsubscribe();
  };
}
