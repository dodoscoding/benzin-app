import Storage from 'expo-sqlite/kv-store';

/** Set while the driver keeps tracking switched off in the settings. */
const KEY = 'trackingPaused';

export const isPaused = () => Storage.getItemSync(KEY) !== null;

export function setPaused(paused: boolean): void {
  if (paused) Storage.setItemSync(KEY, '1');
  else Storage.removeItemSync(KEY);
}
