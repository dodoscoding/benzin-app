import { tyreSensors } from '../../modules/obd-bluetooth';
import { pressureOf } from './decode';
import { anySensors, heard } from './store';

type Listener = { sensor: (id: string, bar: number) => void; unavailable?: () => void };

const listeners = new Set<Listener>();
let subscriptions: { remove: () => void }[] = [];

const failed = (error: unknown) => console.warn('Tyre sensors', error);

/** Hears the sensors nearby until the returned function is called. Only with the app on screen. */
export function listen(listener: Listener): () => void {
  const native = tyreSensors();
  listeners.add(listener);
  if (listeners.size === 1)
    subscriptions = [
      native.addListener('onSensor', ({ id, data }) => {
        const bar = pressureOf(data);
        if (bar !== null) [...listeners].forEach(({ sensor }) => sensor(id, bar));
      }),
      native.addListener('onUnavailable', () =>
        [...listeners].forEach(({ unavailable }) => unavailable?.()),
      ),
    ];
  // Also when it runs already, so that this listener learns that Bluetooth is off.
  native.start().catch(failed);
  return () => {
    if (!listeners.delete(listener) || listeners.size > 0) return;
    subscriptions.forEach((one) => one.remove());
    subscriptions = [];
    native.stop().catch(failed);
  };
}

let following: (() => void) | undefined;

/** Keeps the pressures of the cars' sensors up to date. Without any sensor Bluetooth isn't touched. */
export function followSensors(): void {
  try {
    if (!following && anySensors()) following = listen({ sensor: heard });
  } catch (error) {
    failed(error);
  }
}

export function stopFollowing(): void {
  following?.();
  following = undefined;
}
