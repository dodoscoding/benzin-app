import { beforeEach, expect, it, vi } from 'vitest';

const native: { FuelBridge?: object } = {};
const listen = vi.fn((_event: string, _listener: () => void) => ({ remove: vi.fn() }));
vi.mock('react-native', () => ({
  NativeModules: native,
  NativeEventEmitter: class {
    addListener = listen;
  },
}));

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  delete native.FuelBridge;
});

it('reads the sound system and hears it change', async () => {
  native.FuelBridge = { route: () => ({ uid: '00:12:6F:15:41:33-tacl', name: 'Golf' }) };
  const source = await import('./routeSource');
  expect(source.currentRoute()).toEqual({ uid: '00:12:6F:15:41:33', name: 'Golf' });
  const heard = vi.fn();
  source.onRouteChanged(heard);
  expect(listen).toHaveBeenCalledWith('BenzinAudioRoute', heard);
});

it('knows no sound system without the native part', async () => {
  const source = await import('./routeSource');
  expect(source.currentRoute()).toBeNull();
  expect(source.onRouteChanged(() => {})).toBeUndefined();
});
