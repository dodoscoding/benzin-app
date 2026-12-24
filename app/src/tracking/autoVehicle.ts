import { AppState, NativeModules, NativeEventEmitter } from 'react-native';
import { audioRoute, bindings } from '../db/fleet';
import { subscribe } from '../db/changes';

// Emit once per connection. Opening another car manually is respected until reconnect.
export function observeVehicle(onChange: (id: number | undefined) => void) {
  let last: string | undefined;
  const update = () => {
    const uid = audioRoute()?.uid;
    const id = uid ? bindings().find((b) => b.uid === uid)?.carId : undefined;
    const token = id ? uid + ':' + id : undefined;
    if (token !== last) {
      last = token;
      onChange(id);
    }
  };
  const module = NativeModules.FuelBridge;
  const event = module?.addListener
    ? new NativeEventEmitter(module).addListener('BenzinAudioRoute', update)
    : undefined;
  const state = AppState.addEventListener('change', (s) => {
    if (s === 'active') update();
  });
  const unsubscribe = subscribe(update);
  update();
  return () => {
    event?.remove();
    state.remove();
    unsubscribe();
  };
}
