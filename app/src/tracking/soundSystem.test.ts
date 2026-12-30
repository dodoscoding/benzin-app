import { expect, it } from 'vitest';
import { isBluetoothAddress, soundSystemId } from './soundSystem';

it('knows a Bluetooth sound system by its address, whatever the connection is for', () => {
  const id = '00:12:6F:15:41:33';
  for (const uid of [id, `${id}-tsco`, `${id}-tacl`, `${id.toLowerCase()}-tacl`])
    expect(soundSystemId(uid)).toBe(id);
  expect(isBluetoothAddress(id)).toBe(true);
});

it('leaves every other name as it is, and never gives it to another phone', () => {
  for (const uid of ['AppleUSBAudioEngine:Kia:1', 'CarPlay', '00:12:6F-x', '00:12:6F:15:41:33:44']) {
    expect(soundSystemId(uid)).toBe(uid);
    expect(isBluetoothAddress(uid)).toBe(false);
  }
});
