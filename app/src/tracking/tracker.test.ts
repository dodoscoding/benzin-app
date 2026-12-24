import { expect, it, vi } from 'vitest';
import { TripRecorder } from './recorder';
import { prepareTracking, startTracking, stopTracking, trackingStatus } from './tracker';

const gps = vi.hoisted(() => ({
  DesiredAccuracy: { High: 1 },
  ActivityType: { AutomotiveNavigation: 1 },
  LogLevel: { Verbose: 1 },
  AuthorizationStatus: { Always: 3 },
  ready: vi.fn(async () => ({ enabled: false, isMoving: false })),
  onLocation: vi.fn(),
  onMotionChange: vi.fn(),
  start: vi.fn(async () => ({ enabled: true })),
  stop: vi.fn(async () => ({ enabled: false })),
  getState: vi.fn(async () => ({ enabled: true })),
  getProviderState: vi.fn(async () => ({ enabled: true, status: 3 })),
}));
vi.mock('react-native-background-geolocation', () => ({ default: gps }));
it('tracks only when enabled, checks permission and ignores queued events after stopping', async () => {
  const store = { addPoint: vi.fn(), openPoints: vi.fn(() => []), closeOpenPoints: vi.fn() };
  const recorder = new TripRecorder(store, vi.fn());
  await prepareTracking(recorder);
  const motion = gps.onMotionChange.mock.calls[0][0];
  const location = {
    uuid: 'test',
    timestamp: Date.now(),
    coords: { latitude: 1, longitude: 1, speed: 10, accuracy: 5 },
  };
  motion({ isMoving: true, location });
  expect(store.addPoint).not.toHaveBeenCalled();
  await startTracking();
  expect(await trackingStatus()).toBe('on');
  gps.getProviderState.mockResolvedValueOnce({ enabled: false, status: 3 });
  expect(await trackingStatus()).toBe('limited');
  motion({ isMoving: true, location });
  expect(store.addPoint).toHaveBeenCalledTimes(1);
  await stopTracking();
  expect(gps.stop).toHaveBeenCalledOnce();
  gps.getState.mockResolvedValueOnce({ enabled: false });
  expect(await trackingStatus()).toBe('off');
  motion({ isMoving: true, location });
  gps.onLocation.mock.calls[0][0](location);
  expect(store.addPoint).toHaveBeenCalledTimes(1);
  await startTracking();
  gps.onLocation.mock.calls[0][0](location);
  expect(store.addPoint).toHaveBeenCalledTimes(1);
});
