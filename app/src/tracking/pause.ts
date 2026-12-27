import Storage from 'expo-sqlite/kv-store';

/** Set while the driver keeps tracking switched off in the settings. */
const KEY = 'trackingPaused';

export const isPaused = () => Storage.getItemSync(KEY) !== null;

/** For what only shows the pause: a store that fails must not break a screen or the widget. */
export function shownPaused(): boolean {
  try {
    return isPaused();
  } catch (error) {
    console.warn('Tracking choice not read', error);
    return false;
  }
}

const listeners = new Set<() => void>();

/** Calls back after the driver switched tracking off or on. Returns a function that stops this. */
export function onPausedChanged(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setPaused(paused: boolean): void {
  const before = shownPaused();
  if (paused) Storage.setItemSync(KEY, '1');
  else Storage.removeItemSync(KEY);
  if (paused === before) return;
  listeners.forEach((listener) => {
    try {
      listener();
    } catch (error) {
      console.warn('Pause listener failed', error);
    }
  });
}
