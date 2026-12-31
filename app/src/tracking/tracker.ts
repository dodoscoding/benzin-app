import BackgroundGeolocation, {
  type CurrentPositionRequest,
  type Location,
  type ProviderChangeEvent,
} from 'react-native-background-geolocation';
import { readHistory } from '../db/history';
import { locationProblem, trackingLevel, type LocationProblem } from './locationProblem';
import { isPaused, setPaused } from './pause';
import type { TripRecorder } from './recorder';
import { note } from './trackingLog';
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

let vehicleCheck = () => {};
export function onTrackingWake(check: () => void) {
  vehicleCheck = check;
}
let heartbeat = () => {};
/** Every minute or so of a stop during which `keepAwake` is on. */
export function onHeartbeat(check: () => void) {
  heartbeat = check;
}

/**
 * Keeps iOS from suspending the app while the car stands. It takes battery, so only for as long as
 * the phone is connected to the car.
 */
export function keepAwake(on: boolean): void {
  BackgroundGeolocation.setConfig({ app: { preventSuspend: on } }).catch((error) =>
    console.warn('Staying awake not switched', error),
  );
}

let position: (point: TripPoint) => void = () => {};
/** Hears every position of a drive, also with the app in the background. */
export function onPosition(listener: (point: TripPoint) => void) {
  position = listener;
}

let ready: Promise<unknown> | undefined;
let recorder: TripRecorder | undefined;
/** Set while data is deleted and until tracking starts again: what still arrives is dropped. */
let dropping = false;

let turn: Promise<unknown> = Promise.resolve();

/** Starting and stopping happen one at a time, so that a start can't slip in while data is deleted. */
function inTurn<T>(task: () => Promise<T>): Promise<T> {
  const result = turn.then(task);
  turn = result.catch(() => {});
  return result;
}

/**
 * Switches the library off while iOS has no answer about location, as after "Allow Once". Left on,
 * it asks by itself when the app opens, before the driver chose to.
 */
async function offIfNeverAsked(): Promise<void> {
  if (await locationNeverAsked()) await BackgroundGeolocation.stop();
}

export async function locationNeverAsked(): Promise<boolean> {
  const { status } = await BackgroundGeolocation.getProviderState();
  return status === BackgroundGeolocation.AuthorizationStatus.NotDetermined;
}

/**
 * Safe to call on every launch, including launches iOS makes in the background. A setup that failed
 * is tried again by the next call that needs it, so that the listeners get attached. The library's
 * own start is not repeated by that: it counts as ready after the first try, until the app restarts.
 */
export function prepareTracking(tripRecorder: TripRecorder): Promise<unknown> {
  recorder = tripRecorder;
  ready ??= setUp(tripRecorder).catch((error) => {
    ready = undefined;
    note('setupFailed');
    throw error;
  });
  return ready;
}

/** The setup as it stands, started again if it failed. */
const prepared = () => recorder && prepareTracking(recorder);

/** Nothing may fail after the first listener is attached, or trying again would attach it twice. */
async function setUp(tripRecorder: TripRecorder): Promise<void> {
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
    app: { stopOnTerminate: false, startOnBoot: true, preventSuspend: false, heartbeatInterval: 60 },
    logger: { logLevel: BackgroundGeolocation.LogLevel.Verbose, logMaxDays: 7 },
  });
  vehicleCheck();
  try {
    tripRecorder.resume(state.isMoving, Date.now());
  } catch (error) {
    console.error('Open trip not closed', error); // the next stop closes it
  }
  BackgroundGeolocation.onLocation(
    (location) => {
      if (!location.sample && !dropping) {
        vehicleCheck();
        const point = toPoint(location);
        tripRecorder.point(point, location.is_moving);
        position(point);
      }
    },
    // Without this, the library passes errors such as "no position" to the handler above.
    (error) => {
      note('locationError');
      console.warn('Location error', error);
    },
  );
  BackgroundGeolocation.onMotionChange(({ isMoving, location }) => {
    if (!dropping) {
      vehicleCheck();
      tripRecorder.motion(isMoving, toPoint(location));
    }
  });
  BackgroundGeolocation.onActivityChange?.(() => {
    if (!dropping) vehicleCheck();
  });
  BackgroundGeolocation.onHeartbeat?.(() => {
    if (!dropping) heartbeat();
  });
  BackgroundGeolocation.onProviderChange(() => void refreshLocationProblem());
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
    await ready?.catch(() => {}); // what iOS allows is worth saying also without a setup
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
    note(`problem:${next ?? 'none'}`);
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

async function start(): Promise<void> {
  dropping = false;
  await BackgroundGeolocation.start();
  note('started');
}

/**
 * Roughly where the phone is now, or null without location access. Never opens an iOS window, and
 * the position is not stored.
 */
export const currentPlace = () =>
  placeNow({ samples: 1, maximumAge: 600_000, desiredAccuracy: 1000 });

/** As precisely as iOS gives it, with how many metres it may be off: to name the place one is at. */
export const exactPlace = () => placeNow({ samples: 3, maximumAge: 10_000, desiredAccuracy: 10 });

async function placeNow(
  wanted: Pick<CurrentPositionRequest, 'samples' | 'maximumAge' | 'desiredAccuracy'>,
): Promise<{ latitude: number; longitude: number; accuracy: number } | null> {
  await prepared();
  const { status, enabled } = await BackgroundGeolocation.getProviderState();
  const { Always, WhenInUse } = BackgroundGeolocation.AuthorizationStatus;
  if (!enabled || (status !== Always && status !== WhenInUse)) return null;
  const { coords } = await BackgroundGeolocation.getCurrentPosition({
    ...wanted,
    persist: false,
    timeout: 15,
  });
  return {
    latitude: coords.latitude,
    longitude: coords.longitude,
    accuracy: coords.accuracy,
  };
}

/** Shows the iOS permission prompts the first time. */
export async function startTracking(): Promise<void> {
  try {
    setPaused(false);
  } catch (error) {
    console.warn('Tracking choice not cleared', error); // starting now is what counts
  }
  await prepared();
  try {
    await inTurn(async () => {
      await offIfNeverAsked(); // else a library left on may not ask again
      await start();
    });
  } finally {
    void refreshLocationProblem();
  }
}

/**
 * Stops tracking, then runs the task. Until the task is done, nothing is recorded and nothing starts
 * tracking. Rejects without running the task when tracking can't be stopped.
 *
 * Tracking stays off afterwards, unless the task calls `goOn`. That closes the trip in progress, so
 * that it isn't joined to the next one, and starts tracking again if it was on before.
 */
export async function stopTrackingThen<T>(
  task: (goOn: () => Promise<void>) => Promise<T>,
): Promise<T> {
  try {
    return await inTurn(async () => {
      // A setup that failed must not keep the driver from deleting: stopping is what counts.
      await ready?.catch(() => {});
      const wasOn = await BackgroundGeolocation.getState().then(
        ({ enabled }) => enabled,
        () => false,
      );
      dropping = true;
      try {
        await BackgroundGeolocation.stop();
      } catch (error) {
        dropping = false;
        throw error;
      }
      recorder?.reset();
      return task(async () => {
        try {
          recorder?.close();
        } finally {
          if (wasOn) await start();
        }
      });
    });
  } finally {
    void refreshLocationProblem();
  }
}

/**
 * Starts tracking by itself once a car is saved and access is "Always", so no iOS window can open.
 * Not after the driver switched it off. With anything less, only the driver starts it, on the page that explains why. Call at launch, also
 * one without a screen, and when the app returns to the front.
 */
export async function startTrackingIfAllowed(): Promise<void> {
  try {
    await inTurn(startIfAllowed);
  } finally {
    // Only now, because motion access is read once tracking has started.
    void refreshLocationProblem();
  }
}

async function startIfAllowed(): Promise<void> {
  await prepared();
  if (isPaused()) return;
  if (!readHistory()) return;
  const { status } = await BackgroundGeolocation.getProviderState();
  if (status !== BackgroundGeolocation.AuthorizationStatus.Always) return;
  const { enabled } = await BackgroundGeolocation.getState();
  if (enabled) {
    dropping = false;
    note('on');
  } else await start();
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

/** Deletes the library's own copy of the positions, and its log. The log also if the first fails. */
export async function destroyLibraryData(): Promise<void> {
  try {
    await BackgroundGeolocation.destroyLocations();
  } finally {
    await BackgroundGeolocation.logger.destroyLog();
  }
}

/** Records from now on, without waiting for iOS to notice the drive. Not after it was switched off. */
export async function recordNow(): Promise<void> {
  await prepared();
  await inTurn(async () => {
    const { enabled, isMoving } = await BackgroundGeolocation.getState();
    if (enabled && !isMoving) await BackgroundGeolocation.changePace(true);
  });
}

/** Forces a trip to start or stop. Only for simulator checks. */
export async function forceMoving(isMoving: boolean): Promise<void> {
  await BackgroundGeolocation.changePace(isMoving);
}

export async function trackingStatus(): Promise<'off' | 'limited' | 'on'> {
  await prepared(); // without the listeners nothing is recorded, whatever the library says
  const { enabled } = await BackgroundGeolocation.getState();
  if (!enabled) return 'off';
  const provider: ProviderChangeEvent = await BackgroundGeolocation.getProviderState();
  return trackingLevel(
    locationProblem({
      status: provider.status,
      accuracy: provider.accuracyAuthorization,
      enabled: provider.enabled,
      motionRefused: false, // trips are still recorded without it
    }),
  );
}

/** Switches tracking off until the driver switches it on again. */
export async function pauseTracking(): Promise<void> {
  setPaused(true);
  await stopTracking();
}

export async function stopTracking(): Promise<void> {
  await inTurn(async () => {
    await ready;
    await BackgroundGeolocation.stop();
    note('switchedOff');
    dropping = true;
    recorder?.reset();
    recorder?.close(); // also in a stop, with the car still connected
    vehicleCheck();
  });
}
