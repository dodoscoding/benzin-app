import BackgroundGeolocation, {
  type Location,
  type ProviderChangeEvent,
} from 'react-native-background-geolocation';
import { readHistory } from '../db/history';
import { locationProblem, type LocationProblem } from './locationProblem';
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

/**
 * Switches the library off while iOS has no answer about location, as after "Allow Once". Left on,
 * it asks by itself when the app opens, before the driver chose to.
 */
async function offIfNeverAsked(): Promise<void> {
  const { status } = await BackgroundGeolocation.getProviderState();
  if (status === BackgroundGeolocation.AuthorizationStatus.NotDetermined) {
    await BackgroundGeolocation.stop();
  }
}

/** Safe to call on every launch, including launches iOS makes in the background. */
export function prepareTracking(recorder: TripRecorder): Promise<unknown> {
  ready ??= (async () => {
    await offIfNeverAsked();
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
    BackgroundGeolocation.onProviderChange(() => void refreshLocationProblem());
  })();
  return ready;
}

// Kept here, not in React: the widget needs it also when the app runs without a screen.
let problem: LocationProblem | null | undefined;
let reads = 0;
const problemListeners = new Set<() => void>();

/** Why tracking can't work, null when it can, and undefined until iOS has answered. */
export const currentLocationProblem = () => problem;

/** Calls the listener when the problem changes. Returns a function that stops this. */
export function onLocationProblemChanged(listener: () => void): () => void {
  problemListeners.add(listener);
  return () => {
    problemListeners.delete(listener);
  };
}

/**
 * Motion access can only be asked for. With "Always" and tracking started, iOS has asked already, so
 * asking again only answers; at any other time it could open the iOS window.
 */
async function motionRefused(status: number): Promise<boolean> {
  if (status !== BackgroundGeolocation.AuthorizationStatus.Always) return false;
  if (!(await BackgroundGeolocation.getState()).enabled) return false;
  try {
    await BackgroundGeolocation.requestPermission('motion');
    return false;
  } catch (answer) {
    return answer === 5; // the library's "refused"; others, such as no motion hardware, are not
  }
}

/** Reads again what iOS allows. A failed read keeps what was known. */
export async function refreshLocationProblem(): Promise<void> {
  const read = ++reads;
  try {
    await ready;
    const provider: ProviderChangeEvent = await BackgroundGeolocation.getProviderState();
    const next = locationProblem({
      status: provider.status,
      accuracy: provider.accuracyAuthorization,
      enabled: provider.enabled,
      motionRefused: await motionRefused(provider.status),
    });
    // Answers can arrive out of order: a later read is already under way.
    if (read !== reads || next === problem) return;
    problem = next;
    // One that fails must not keep the others from hearing it.
    problemListeners.forEach((listener) => {
      try {
        listener();
      } catch (error) {
        console.error('Location listener failed', error);
      }
    });
  } catch (error) {
    console.warn('Location state not read', error);
  }
}

/** Shows the iOS permission prompts the first time. */
export async function startTracking(): Promise<void> {
  await ready;
  try {
    await offIfNeverAsked(); // else a library left on may not ask again
    await BackgroundGeolocation.start();
  } finally {
    void refreshLocationProblem();
  }
}

/**
 * Starts tracking by itself once a car is saved and access is "Always", so no iOS window can open.
 * With anything less, only the driver starts it, on the page that explains why. Call at launch, also
 * one without a screen, and when the app returns to the front.
 */
export async function startTrackingIfAllowed(): Promise<void> {
  try {
    await startIfAllowed();
  } finally {
    // Only now, because motion access is read once tracking has started.
    void refreshLocationProblem();
  }
}

async function startIfAllowed(): Promise<void> {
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
  const { AuthorizationStatus, AccuracyAuthorization } = BackgroundGeolocation;
  return provider.status === AuthorizationStatus.Always &&
    provider.accuracyAuthorization === AccuracyAuthorization.Full
    ? 'on'
    : 'limited';
}
