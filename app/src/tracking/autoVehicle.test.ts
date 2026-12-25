import { expect, vi, it } from 'vitest';
import { observeVehicle, startVehicleChecks, checkVehicle } from './autoVehicle';
const mock = vi.hoisted(() => ({
  route: '',
  select: vi.fn(),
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
vi.mock('../../modules/car-route', () => ({ carRoute: null }));
vi.mock('../db/fleet', () => ({
  fleet: () => ({ active: 1 }),
  resolvePendingDrive: vi.fn(),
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
