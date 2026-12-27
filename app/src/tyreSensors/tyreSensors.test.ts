import { beforeEach, expect, it, vi } from 'vitest';

const kept = new Map<string, string>();
vi.mock('expo-sqlite/kv-store', () => ({
  default: {
    getItemSync: (key: string) => kept.get(key) ?? null,
    setItemSync: (key: string, value: string) => void kept.set(key, value),
    removeItemSync: (key: string) => void kept.delete(key),
    getAllKeysSync: () => [...kept.keys()],
  },
}));
const native = {
  events: new Map<string, (event: object) => void>(),
  start: vi.fn(),
  stop: vi.fn(),
};
vi.mock('../../modules/obd-bluetooth', () => ({
  tyreSensors: () => ({
    addListener: (name: string, listener: (event: object) => void) => {
      native.events.set(name, listener);
      return { remove: () => native.events.delete(name) };
    },
    start: native.start,
    stop: native.stop,
  }),
}));

const { pressureOf } = await import('./decode');
const { forgetSensors, heard, readSensors, saveSensors } = await import('./store');
const { followSensors, listen, stopFollowing } = await import('./listen');
const { readTyres, saveTyres } = await import('../weather/tyreStore');

const four = (time: number, bar = 2.3) => ({
  frontLeft: { id: 'fl', bar, time },
  frontRight: { id: 'fr', bar, time },
  rearLeft: { id: 'rl', bar, time },
  rearRight: { id: 'rr', bar, time },
});

beforeEach(() => {
  stopFollowing();
  kept.clear();
  vi.resetAllMocks();
  native.start.mockResolvedValue(undefined);
  native.stop.mockResolvedValue(undefined);
});

it('reads the two published examples', () => {
  expect(pressureOf('281e1401558536')! * 14.5038).toBeCloseTo(19.6);
  expect(pressureOf('281d130105a376')! * 14.5038).toBeCloseTo(11.6);
});

it('takes nothing from another kind of broadcast', () => {
  for (const data of ['', '4c001005', '281e14ffff8536', '281e140155853600'])
    expect(pressureOf(data)).toBeNull();
  expect(pressureOf('281e1400908536')).toBe(0);
});

it('makes a measurement of the four, with the oldest time', () => {
  saveSensors(1, four(1000));
  heard('rr', 1.9, 60_000);
  expect(readTyres(1).measured).toMatchObject({ time: 1000, rearRight: 2.3, fromSensors: true });
  heard('fl', 2.3, 61_000);
  heard('fr', 2.3, 62_000);
  heard('rl', 2.3, 63_000);
  expect(readTyres(1).measured).toMatchObject({ time: 60_000, rearRight: 1.9 });
});

it('leaves a newer typed measurement, and doesn’t mix values of different days', () => {
  const typed = { frontLeft: 2, frontRight: 2, rearLeft: 2, rearRight: 2, unit: 'psi' } as const;
  saveTyres(1, { measured: { ...typed, time: 5000, temperature: 10 } });
  saveSensors(1, four(1000));
  heard('fl', 2.5, 2 * 24 * 3600_000);
  expect(readTyres(1).measured).toMatchObject({ time: 5000, frontLeft: 2 });
});

it('saves for the car that has the sensor, and ignores a stranger’s', () => {
  saveSensors(1, four(0));
  saveSensors(2, {
    ...four(0),
    frontLeft: { id: 'other', bar: 2, time: 0 },
    frontRight: { id: 'o2', bar: 2, time: 0 },
    rearLeft: { id: 'o3', bar: 2, time: 0 },
    rearRight: { id: 'o4', bar: 2, time: 0 },
  });
  heard('other', 1.5, 20_000);
  heard('stranger', 9, 20_000);
  expect(readSensors(1)).toEqual(four(0));
  expect(readSensors(2)!.frontLeft).toEqual({ id: 'other', bar: 1.5, time: 20_000 });
  forgetSensors();
  expect(readSensors(2)).toBeNull();
});

it('leaves Bluetooth alone until a car has sensors, and stops after the last listener', () => {
  followSensors();
  expect(native.start).not.toHaveBeenCalled();
  saveSensors(1, four(0));
  followSensors();
  const sensor = vi.fn();
  const stop = listen({ sensor });
  native.events.get('onSensor')!({ id: 'fl', data: '281e1401558536' });
  expect(sensor).toHaveBeenCalledOnce();
  expect(readSensors(1)!.frontLeft.bar).toBeCloseTo(1.35);
  stopFollowing();
  expect(native.stop).not.toHaveBeenCalled();
  stop();
  expect(native.stop).toHaveBeenCalledOnce();
});
