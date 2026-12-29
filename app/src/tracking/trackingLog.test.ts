import { beforeEach, expect, it, vi } from 'vitest';
import { noteText } from '../screens/trackingLogText';
import { TripRecorder } from './recorder';
import { forgetTrackingLog, note, trackingLog } from './trackingLog';
import type { Trip, TripPoint } from './trip';

const stored = new Map<string, string>();
vi.mock('expo-sqlite/kv-store', () => ({
  default: {
    getItemSync: (key: string) => stored.get(key) ?? null,
    setItemSync: (key: string, value: string) => void stored.set(key, value),
    removeItemSync: (key: string) => void stored.delete(key),
  },
}));

const point = (i: number, speed: number, accuracy = 8): TripPoint => ({
  id: `p${i}`,
  time: i * 10_000,
  latitude: 35 + (i * speed * 10) / 111_195,
  longitude: 33,
  accuracy,
  speed,
});

/** Records a drive of these points and tells the steps, oldest first. */
function steps(points: TripPoint[]) {
  let open: TripPoint[] = [];
  const recorder = new TripRecorder(
    {
      addPoint: (p) => void open.push(p),
      openPoints: () => open,
      closeOpenPoints: (_trip: Trip | null) => void (open = []),
    },
    () => {},
  );
  recorder.motion(true, points[0]);
  points.slice(1).forEach((p) => recorder.point(p, true));
  recorder.motion(false, points[points.length - 1]);
  return trackingLog()
    .map(({ step }) => step)
    .reverse();
}

const drive = (n: number, speed: number, accuracy?: number) =>
  Array.from({ length: n }, (_, i) => point(i, speed, accuracy));

beforeEach(() => stored.clear());

it('tells what became of a drive', () => {
  expect(steps(drive(20, 20))).toEqual(['moving', 'saved']);
  expect(noteText(trackingLog()[0])).toBe('Yolculuk kaydedildi: 3,8 km');
});

it.each([
  ['dropped:slow', drive(20, 2)],
  ['dropped:short', drive(4, 10)],
  ['dropped:inaccurate', drive(20, 20, 200)],
] as const)('tells why a drive was dropped: %s', (step, points) => {
  expect(steps(points)).toEqual(['moving', step]);
  expect(trackingLog()[0].points).toBe(points.length);
});

it('keeps the newest steps, without repeats', () => {
  note('opened');
  note('opened');
  expect(trackingLog()).toHaveLength(1);
  for (let i = 0; i < 200; i++) note(i % 2 ? 'moving' : 'started');
  expect(trackingLog()).toHaveLength(80);
  expect(trackingLog()[0].step).toBe('moving');
  forgetTrackingLog();
  expect(trackingLog()).toEqual([]);
});

it('never fails, also when the log is damaged', () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  stored.set('trackingLog', '{');
  note('started');
  expect(trackingLog()[0].step).toBe('started');
});
