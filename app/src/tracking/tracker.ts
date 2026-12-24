import BackgroundGeolocation, {
  type Location,
  type ProviderChangeEvent,
} from 'react-native-background-geolocation';
import { readHistory } from '../db/history';
import type { TripRecorder } from './recorder';
import type { TripPoint } from './trip';

function toPoint(location: Location): TripPoint {
  return {
    id: location.uuid,
    time: new Date(location.timestamp).getTime(),
    latitude: location.coords.latitude,
    longitude: location.coords.longitude,
    accuracy: location.coords.accuracy,
    speed: location.coords.speed ?? -1,
  };
}

let ready: Promise<unknown> | undefined;

/** Safe to call on every launch, including launches iOS makes in the background. */
export function prepareTracking(recorder: TripRecorder): Promise<unknown> {
  ready ??= (async () => {
    const state = await BackgroundGeolocation.ready({
      geolocation: {
        desiredAccuracy: BackgroundGeolocation.DesiredAccuracy.High,
        activityType: BackgroundGeolocation.ActivityType.AutomotiveNavigation,
        distanceFilter: 20,
        disableElasticity: true, // keep 20 m spacing at speed, so curves are measured
        stopTimeout: 5,
        locationAuthorizationRequest: 'Always',
        disableLocationAuthorizationAlert: true, // the app says what is wrong itself
      },
      app: { stopOnTerminate: false, startOnBoot: true },
      logger: { logLevel: BackgroundGeolocation.LogLevel.Verbose, logMaxDays: 7 },
    });
    recorder.resume(state.isMoving, Date.now());
    BackgroundGeolocation.onLocation(
      (location) => {
        if (!location.sample) recorder.point(toPoint(location));
      },
      // Without this, the library passes errors such as "no position" to the handler above.
      (error) => console.warn('Location error', error),
    );
    BackgroundGeolocation.onMotionChange(({ isMoving, location }) => {
      recorder.motion(isMoving, toPoint(location));
    });
  })();
  return ready;
}

/** Shows the iOS permission prompts the first time. */
export async function startTracking(): Promise<void> {
  await ready;
  await BackgroundGeolocation.start();
}

/**
 * Starts tracking by itself once a car is saved and access is "Always", so no iOS window can open.
 * With anything less, only the driver starts it, on the page that explains why. Call at launch, also
 * one without a screen, and when the app returns to the front.
 */
export async function startTrackingIfAllowed(): Promise<void> {
  await ready;
  if (!readHistory()) return;
  const { status } = await BackgroundGeolocation.getProviderState();
  if (status !== BackgroundGeolocation.AuthorizationStatus.Always) return;
  const { enabled } = await BackgroundGeolocation.getState();
  if (!enabled) await BackgroundGeolocation.start();
}

/**
 * Whether to explain location after the first car is saved. With "Always" allowed already, tracking
 * starts by itself, so the page would offer a "Şimdi değil" that isn't true.
 */
export async function needsLocationIntro(): Promise<boolean> {
  await ready;
  const { status } = await BackgroundGeolocation.getProviderState();
  return status !== BackgroundGeolocation.AuthorizationStatus.Always;
}

/** Forces a trip to start or stop. Only for simulator checks. */
export async function forceMoving(isMoving: boolean): Promise<void> {
  await BackgroundGeolocation.changePace(isMoving);
}

export async function trackingStatus(): Promise<'off' | 'limited' | 'on'> {
  await ready;
  const { enabled } = await BackgroundGeolocation.getState();
  if (!enabled) return 'off';
  const provider: ProviderChangeEvent = await BackgroundGeolocation.getProviderState();
  return provider.status === BackgroundGeolocation.AuthorizationStatus.Always ? 'on' : 'limited';
}
