import { expect, vi, it } from 'vitest';
import { observeVehicle } from './autoVehicle';
const mock = vi.hoisted(() => ({
  route: '',
  onRoute: () => {},
  onState: (_s: string) => {
    void _s;
  },
  remove: vi.fn(),
}));
vi.mock('react-native', () => ({
  NativeModules: { FuelBridge: { addListener: () => {} } },
  NativeEventEmitter: class {
    addListener(_key: string, listen: () => void) {
      mock.onRoute = listen;
      return { remove: mock.remove };
    }
  },
  AppState: {
    addEventListener: (_key: string, listen: (s: string) => void) => {
      mock.onState = listen;
      return { remove: mock.remove };
    },
  },
}));
vi.mock('../db/fleet', () => ({
  audioRoute: () => ({ uid: mock.route }),
  bindings: () => [
    { uid: 'car', carId: 2 },
    { uid: 'other', carId: 3 },
  ],
}));
it('follows a paired connection once, supports reconnect and ignores unrelated outputs', () => {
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
  expect(mock.remove).toHaveBeenCalledTimes(2);
});
