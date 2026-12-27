import { beforeEach, expect, it, vi } from 'vitest';
import { placeNote, weatherPlace } from './place';

const phone = vi.hoisted(() => ({ currentPlace: vi.fn() }));
vi.mock('../tracking/tracker', () => phone);
const database = vi.hoisted(() => ({ getFirstSync: vi.fn() }));
vi.mock('../db/database', () => ({ db: database }));
const consent = vi.hoisted(() => ({ weatherAnswer: vi.fn() }));
vi.mock('./consent', () => consent);

const NOW = new Date(2026, 11, 24, 12, 0).getTime();
const HOUR = 3_600_000;
const tripEnd = (time: number) =>
  database.getFirstSync.mockReturnValue({ latitude: 35.1, longitude: 33.3, time });

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  consent.weatherAnswer.mockReturnValue('yes');
  tripEnd(NOW - HOUR);
});

it('is where the phone is now', async () => {
  phone.currentPlace.mockResolvedValue({ latitude: 41, longitude: 29 });
  expect(await weatherPlace()).toEqual({ from: 'phone', latitude: 41, longitude: 29 });
});

it('is the end of the last trip when the position can’t be read', async () => {
  phone.currentPlace.mockRejectedValue(new Error('timeout'));
  expect(await weatherPlace()).toEqual({
    from: 'trip',
    latitude: 35.1,
    longitude: 33.3,
    time: NOW - HOUR,
  });
});

it.each([
  ['24 hours old', 'trip', NOW - 24 * HOUR],
  ['older than 24 hours', 'none', NOW - 24 * HOUR - 1],
  ['in the future', 'none', NOW + 1],
])('gives for a trip end that is %s: %s', async (_, from, time) => {
  phone.currentPlace.mockRejectedValue(new Error('timeout'));
  tripEnd(time);
  expect(await weatherPlace()).toMatchObject({ from });
});

it('is none without a position and any trip', async () => {
  phone.currentPlace.mockRejectedValue(new Error('timeout'));
  database.getFirstSync.mockReturnValue(null);
  expect(await weatherPlace()).toEqual({ from: 'none' });
});

it('has no access without location access, also when there are trips from before', async () => {
  phone.currentPlace.mockResolvedValue(null);
  expect(await weatherPlace()).toEqual({ from: 'noAccess' });
  expect(database.getFirstSync).not.toHaveBeenCalled();
});

it('says where the weather is from, unless it is where the phone is', () => {
  const trip = { from: 'trip', latitude: 35.1, longitude: 33.3 } as const;
  expect(placeNote({ from: 'phone', latitude: 41, longitude: 29 }, NOW)).toBe('');
  expect(placeNote({ ...trip, time: NOW - HOUR }, NOW)).toBe(
    'Konumun alınamadı. Hava, son yolculuğunun bittiği yere göre (11:00).',
  );
  expect(placeNote({ ...trip, time: NOW - 18 * HOUR }, NOW)).toBe(
    'Konumun alınamadı. Hava, son yolculuğunun bittiği yere göre (dün 18:00).',
  );
  expect(placeNote({ from: 'noAccess' }, NOW)).toBe('Hava için konum izni gerekiyor.');
  expect(placeNote({ from: 'none' }, NOW)).toBe(
    'Konumun şu an alınamadı, bu yüzden hava gösterilmiyor.',
  );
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
