import { beforeEach, expect, it, vi } from 'vitest';
import { weatherPlace } from './place';

const phone = vi.hoisted(() => ({ currentPlace: vi.fn() }));
vi.mock('../tracking/tracker', () => phone);
const database = vi.hoisted(() => ({ getFirstSync: vi.fn() }));
vi.mock('../db/database', () => ({ db: database }));
const consent = vi.hoisted(() => ({ weatherAnswer: vi.fn() }));
vi.mock('./consent', () => consent);

beforeEach(() => {
  vi.resetAllMocks();
  consent.weatherAnswer.mockReturnValue('yes');
  database.getFirstSync.mockReturnValue({ latitude: 35.1, longitude: 33.3 });
});

it('is where the phone is now', async () => {
  phone.currentPlace.mockResolvedValue({ latitude: 41, longitude: 29 });
  expect(await weatherPlace()).toEqual({ latitude: 41, longitude: 29 });
});

it('is the end of the last trip when the position can’t be read', async () => {
  phone.currentPlace.mockRejectedValue(new Error('timeout'));
  expect(await weatherPlace()).toEqual({ latitude: 35.1, longitude: 33.3 });
});

it('is none without location access, also when there are trips from before', async () => {
  phone.currentPlace.mockResolvedValue(null);
  expect(await weatherPlace()).toBeNull();
});

it.each(['no', undefined])('reads no position while the answer is %s', async (answer) => {
  consent.weatherAnswer.mockReturnValue(answer);
  expect(await weatherPlace()).toBeNull();
  expect(phone.currentPlace).not.toHaveBeenCalled();
  expect(database.getFirstSync).not.toHaveBeenCalled();
});

it.each([
  ['read', () => Promise.resolve({ latitude: 41, longitude: 29 })],
  ['not read', () => Promise.reject(new Error('timeout'))],
])('is none when switched off while the position is %s', async (_, position) => {
  phone.currentPlace.mockImplementation(() => {
    consent.weatherAnswer.mockReturnValue('no');
    return position();
  });
  expect(await weatherPlace()).toBeNull();
  expect(database.getFirstSync).not.toHaveBeenCalled();
});
