import { requireNativeModule } from 'expo';

export type Adapter = { id: string; name: string };

export type ObdBluetooth = {
  /** The Bluetooth LE devices with a name that can be heard nearby. Takes a few seconds. */
  scan: () => Promise<Adapter[]>;
  connect: (id: string) => Promise<void>;
  /** Writes one adapter command and resolves with the answer, up to the adapter's ">" prompt. */
  send: (command: string) => Promise<string>;
  disconnect: () => Promise<void>;
};

// Looked up on the call, so that a build without the module still opens. iOS only.
export const obdBluetooth = () => requireNativeModule<ObdBluetooth>('ObdBluetooth');

type TyreSensorEvents = {
  /** A broadcast of a sensor on a tyre's valve: iOS's own name for it, and its bytes in hex. */
  onSensor: (event: { id: string; data: string }) => void;
  /** Bluetooth is off or not allowed. */
  onUnavailable: () => void;
};
type TyreSensors = {
  addListener: <Name extends keyof TyreSensorEvents>(
    name: Name,
    listener: TyreSensorEvents[Name],
  ) => { remove: () => void };
  start: () => Promise<void>;
  stop: () => Promise<void>;
};
export const tyreSensors = () => requireNativeModule<TyreSensors>('TyreSensors');
