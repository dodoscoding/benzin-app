import { beforeEach, expect, it, vi } from 'vitest';
import { pair, paired, syncRoute, selected, selection } from './vehicle';

const state = vi.hoisted(() => ({ values: new Map<string, string>(), current: vi.fn() }));
vi.mock('expo', () => ({ requireNativeModule: () => ({ current: state.current }) }));
vi.mock('expo-sqlite/kv-store', () => ({
  default: {
    getItemSync: (key: string) => state.values.get(key) ?? null,
    setItemSync: (key: string, value: string) => state.values.set(key, value),
    removeItemSync: (key: string) => state.values.delete(key),
  },
}));
const route = { uid: 'one', name: 'Car', kind: 'BluetoothA2DP' };
const golf = { id: 'volkswagen-golf-2017', color: '#17191e' };
const toyota = { id: 'toyota-corolla-2025', color: '#ffffff' };
beforeEach(() => {
  state.values.clear();
  state.current.mockReturnValue(route);
  state.values.set(selection, JSON.stringify(toyota));
});
it('switches by port UID and remembers the last selection after disconnect', () => {
  pair(route, golf);
  syncRoute();
  expect(selected()).toEqual(golf);
  state.current.mockReturnValue(null);
  expect(paired(syncRoute())).toBeUndefined();
  expect(selected()).toEqual(golf);
});
it('ignores unknown outputs with the same name and removed pairings', () => {
  pair({ ...route, uid: 'two' }, golf);
  syncRoute();
  expect(selected()).toEqual(toyota);
  pair(route, golf);
  pair(route);
  syncRoute();
  expect(selected()).toEqual(toyota);
});
it('uses the latest garage color for wired and wireless connections', () => {
  const usb = { ...route, uid: 'usb', kind: 'USBAudio' };
  pair(route, golf);
  pair(usb, golf);
  state.values.set('garage.v1.color.' + golf.id, '#7927da');
  expect(paired(usb)?.color).toBe('#7927da');
  expect(paired(route)).toEqual(paired(usb));
});
