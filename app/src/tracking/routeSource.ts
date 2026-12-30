import { NativeEventEmitter, NativeModules } from 'react-native';
import { soundSystemId } from './soundSystem';

export type AudioRoute = { uid: string; name: string };

/**
 * The app's side of widget-extension: it fills the widgets, shows the drive card and knows the
 * sound system the phone plays through. Missing only where the app runs without its own iOS build.
 */
export const bridge = NativeModules.FuelBridge;

export function currentRoute(): AudioRoute | null {
  const route: AudioRoute | null | undefined = bridge?.route?.();
  return route ? { ...route, uid: soundSystemId(route.uid) } : null;
}

/** Calls back when an automation in Shortcuts asks to record, as the car has just connected. */
export function onDriveAsked(listener: () => void): void {
  if (bridge) new NativeEventEmitter(bridge).addListener('BenzinDriveAsked', listener);
}

export function onRouteChanged(listener: () => void): { remove(): void } | undefined {
  if (bridge) return new NativeEventEmitter(bridge).addListener('BenzinAudioRoute', listener);
}
