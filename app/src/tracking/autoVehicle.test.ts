import { expect, vi, it } from 'vitest';
import { observeVehicle, startVehicleChecks, checkVehicle, connectionToCar, nameVehicle } from './autoVehicle';
const mock = vi.hoisted(() => ({
  route: '',
  select: vi.fn(),
  resolve: vi.fn(),
  activate: vi.fn(),
  connected: vi.fn(),
  onRoute: () => {},
  onState: (_s: string) => {
    void _s;
  },
  remove: vi.fn(),
}));
vi.mock('react-native', () => ({
  NativeModules: {
    FuelBridge: {
      routes: vi.fn(),
      activate: mock.activate,
      connected: mock.connected,
      addListener: () => {},
    },
  },
  NativeEventEmitter: class {
    addListener(_key: string, listen: () => void) {
      mock.onRoute = listen;
      return { remove: mock.remove };
    }
  },
  AppState: {
    currentState: 'background',
    addEventListener: (_key: string, listen: (s: string) => void) => {
      mock.onState = listen;
      return { remove: mock.remove };
    },
  },
}));
vi.mock('../db/fleet', () => ({
  fleet: () => ({ active: 1, riding: 2 }),
  resolvePendingDrive: mock.resolve,
  selectCar: mock.select,
  audioRoute: () => ({ uid: mock.route }),
  bindings: () => [
    { uid: 'car', carId: 2 },
    { uid: 'other', carId: 3 },
  ],
}));
it('follows a paired connection once, supports reconnect and ignores unrelated outputs', () => {
  const shutdown = startVehicleChecks();
  const change = vi.fn();
  const stop = observeVehicle(change);
  mock.route = 'earbuds';
  mock.onRoute();
  expect(change).not.toHaveBeenCalled();
  mock.route = 'car';
  mock.onRoute();
  mock.onState('active');
  expect(change.mock.calls).toEqual([[2]]);
  mock.route = '';
  mock.onRoute();
  mock.route = 'car';
  mock.onRoute();
  mock.route = 'other';
  mock.onState('active');
  expect(change.mock.calls).toEqual([[2], [undefined], [2], [3]]);
  stop();
  shutdown?.();
  expect(mock.remove).toHaveBeenCalledTimes(2);
});

it('updates the active widget and car on a tracking wake without a mounted React screen', () => {
  mock.route = '';
  const shutdown = startVehicleChecks();
  mock.route = 'other';
  checkVehicle();
  expect(mock.select).toHaveBeenLastCalledWith(3);
  expect(mock.activate).toHaveBeenLastCalledWith('3');
  expect(mock.connected).toHaveBeenLastCalledWith('3');
  mock.route = '';
  checkVehicle();
  expect(mock.connected).toHaveBeenLastCalledWith('');
  shutdown?.();
});

it('gives the drive to the car that an automation named, for 2 minutes and after a paired one', () => {
  vi.useFakeTimers();
  mock.resolve.mockClear();
  mock.route = '';
  nameVehicle(3);
  checkVehicle();
  mock.route = 'car';
  checkVehicle();
  mock.route = '';
  vi.advanceTimersByTime(120_000);
  checkVehicle();
  expect(mock.resolve.mock.calls).toEqual([[3], [2]]);
  vi.useRealTimers();
});

it('tells the car being driven from another one and from earbuds', () => {
  const [mine, other, none] = ['car', 'other', 'earbuds'].map((route) => {
    mock.route = route;
    return connectionToCar();
  });
  expect([mine, other, none]).toEqual(['same', 'other', 'none']);
});
