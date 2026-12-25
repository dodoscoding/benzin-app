import { NativeEventEmitter, NativeModules } from 'react-native';

export type AudioRoute = { uid: string; name: string };

/**
 * The app's side of widget-extension: it fills the widgets, shows the drive card and knows the
 * sound system the phone plays through. Missing only where the app runs without its own iOS build.
 */
export const bridge = NativeModules.FuelBridge;

export function currentRoute(): AudioRoute | null {
  return bridge?.route?.() ?? null;
}

export function onRouteChanged(listener: () => void): { remove(): void } | undefined {
  if (bridge) return new NativeEventEmitter(bridge).addListener('BenzinAudioRoute', listener);
}
