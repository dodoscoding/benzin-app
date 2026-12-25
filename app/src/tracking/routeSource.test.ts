import { beforeEach, expect, it, vi } from 'vitest';

const native: { FuelBridge?: object } = {};
const listen = vi.fn((_event: string, _listener: () => void) => ({ remove: vi.fn() }));
vi.mock('react-native', () => ({
  NativeModules: native,
  NativeEventEmitter: class {
    addListener = listen;
  },
  AppState: { currentState: 'active', addEventListener: () => ({ remove: vi.fn() }) },
}));
const module = {
  current: vi.fn(),
  addListener: vi.fn((_event: string, _listener: () => void) => ({ remove: vi.fn() })),
};
let carRoute: typeof module | null;
vi.mock('../../modules/car-route', () => ({
  get carRoute() {
    return carRoute;
  },
}));
const selectCar = vi.fn();
vi.mock('../db/fleet', () => ({
  fleet: () => ({ active: 1 }),
  bindings: () => [{ uid: 'car', carId: 2 }],
  audioRoute: () => module.current(),
  resolvePendingDrive: vi.fn(),
  selectCar,
}));

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  delete native.FuelBridge;
  carRoute = module;
  module.current.mockReturnValue(null);
});

it('reads the sound system through our module in a normal build', async () => {
  const source = await import('./routeSource');
  expect(source.canReadRoute).toBe(true);
  expect(source.currentRoute()).toBeNull();
  module.current.mockReturnValue({ uid: 'car', name: 'Golf' });
  expect(source.currentRoute()).toEqual({ uid: 'car', name: 'Golf' });
});

it("prefers the test project's bridge, so that nothing is heard twice", async () => {
  native.FuelBridge = { route: () => ({ uid: 'test', name: 'Test' }) };
  const source = await import('./routeSource');
  expect(source.currentRoute()).toEqual({ uid: 'test', name: 'Test' });
  source.onRouteChanged(() => {});
  expect(listen).toHaveBeenCalledOnce();
  expect(module.addListener).not.toHaveBeenCalled();
});

it('knows no sound system in a build with neither', async () => {
  carRoute = null;
  const source = await import('./routeSource');
  expect(source.canReadRoute).toBe(false);
  expect(source.currentRoute()).toBeNull();
  expect(source.onRouteChanged(() => {})).toBeUndefined();
});

it('switches to the paired car when it connects, without the test project', async () => {
  vi.useFakeTimers();
  const { startVehicleChecks } = await import('./autoVehicle');
  const stop = startVehicleChecks();
  module.current.mockReturnValue({ uid: 'car', name: 'Golf' });
  module.addListener.mock.lastCall![1]();
  expect(selectCar).toHaveBeenCalledWith(2);
  stop?.();
  vi.useRealTimers();
});
