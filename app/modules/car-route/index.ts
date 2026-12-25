import { type NativeModule, requireOptionalNativeModule } from 'expo';

/** A car's sound system that the phone plays through. */
export type AudioRoute = { uid: string; name: string };

declare class CarRoute extends NativeModule<{ changed: () => void }> {
  current(): AudioRoute | null;
}

/** Reads the active sound output only. Null in a build without the module. iOS only. */
export const carRoute = requireOptionalNativeModule<CarRoute>('CarRoute');
