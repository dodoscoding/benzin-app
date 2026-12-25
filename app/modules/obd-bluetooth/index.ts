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
