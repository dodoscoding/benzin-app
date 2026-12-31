import { beforeEach, expect, it, vi } from 'vitest';
import { followAskedDrives } from './askedDrive';

const mock = vi.hoisted(() => ({
  asked: null as string | null,
  ask: () => {},
  record: vi.fn(),
  name: vi.fn(),
}));
vi.mock('./routeSource', () => ({
  bridge: { driveAsked: () => mock.asked, driveAnswered: () => (mock.asked = null) },
  onDriveAsked: (listener: () => void) => (mock.ask = listener),
}));
vi.mock('./tracker', () => ({ recordNow: mock.record }));
vi.mock('./autoVehicle', () => ({ nameVehicle: mock.name, checkVehicle: vi.fn() }));
vi.mock('./trackingLog', () => ({ note: vi.fn() }));
const settled = () => vi.waitFor(() => expect(mock.asked).toBeNull());

beforeEach(() => {
  mock.asked = null;
  mock.record.mockReset().mockResolvedValue(undefined);
  mock.name.mockReset();
});

it('records for the car of an automation that launched the app', async () => {
  mock.asked = '2';
  followAskedDrives();
  await settled();
  expect(mock.name.mock.calls).toEqual([[2]]);
  expect(mock.record).toHaveBeenCalledTimes(1);
});

it('does nothing at an ordinary launch, and records when asked later, also without a car', async () => {
  followAskedDrives();
  expect(mock.record).not.toHaveBeenCalled();
  mock.asked = '';
  mock.ask();
  await settled();
  expect(mock.record).toHaveBeenCalledTimes(1);
  expect(mock.name).not.toHaveBeenCalled();
});

it('answers also when recording fails, so that the next automation is heard', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  mock.record.mockRejectedValueOnce(new Error('off'));
  mock.asked = '2';
  followAskedDrives();
  await settled();
  mock.asked = '3';
  mock.ask();
  await settled();
  expect(mock.record).toHaveBeenCalledTimes(2);
});
