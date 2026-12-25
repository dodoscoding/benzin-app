import { NativeEventEmitter, NativeModules } from 'react-native';
import { carRoute, type AudioRoute } from '../../modules/car-route';

/**
 * The native part of the "Benzin Test" project (test-widget), which has its own widgets and drive
 * card. Other builds don't have it: they read the car's sound system through modules/car-route and
 * have the widget of widget/FuelWidget.tsx.
 */
export const testBridge = NativeModules.FuelBridge;

export function currentRoute(): AudioRoute | null {
  return (testBridge ? testBridge.route?.() : carRoute?.current()) ?? null;
}

/** Whether this build can tell which car it is connected to. */
export const canReadRoute = Boolean(testBridge ?? carRoute);

export function onRouteChanged(listener: () => void): { remove(): void } | undefined {
  if (testBridge)
    return new NativeEventEmitter(testBridge).addListener('BenzinAudioRoute', listener);
  return carRoute?.addListener('changed', listener);
}
