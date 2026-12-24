import BackgroundGeolocation, {
  type Location,
  type ProviderChangeEvent,
} from 'react-native-background-geolocation';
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

let activeRecorder: TripRecorder | undefined;
let acceptingPoints = false;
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
      },
      app: { stopOnTerminate: false, startOnBoot: true },
      logger: { logLevel: BackgroundGeolocation.LogLevel.Verbose, logMaxDays: 7 },
    });
    activeRecorder = recorder;
    acceptingPoints = state.enabled;
    recorder.resume(state.enabled && state.isMoving, Date.now());
    BackgroundGeolocation.onLocation(
      (location) => {
        if (acceptingPoints && !location.sample) recorder.point(toPoint(location));
      },
      // Without this, the library passes errors such as "no position" to the handler above.
      (error) => console.warn('Location error', error),
    );
    BackgroundGeolocation.onMotionChange(({ isMoving, location }) => {
      if (acceptingPoints) recorder.motion(isMoving, toPoint(location));
    });
  })();
  return ready;
}

/** Shows the iOS permission prompts the first time. */
export async function startTracking(): Promise<void> {
  await ready;
  acceptingPoints = true;
  try {
    acceptingPoints = (await BackgroundGeolocation.start()).enabled;
  } catch (e) {
    acceptingPoints = false;
    throw e;
  }
}

export async function stopTracking(): Promise<void> {
  await ready;
  await BackgroundGeolocation.stop();
  acceptingPoints = false;
  activeRecorder?.resume(false, Date.now());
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
  return provider.enabled && provider.status === BackgroundGeolocation.AuthorizationStatus.Always
    ? 'on'
    : 'limited';
}
