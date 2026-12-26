import { expect, it, vi } from 'vitest';
import { weatherPlace } from './place';

const phone = vi.hoisted(() => ({ currentPlace: vi.fn() }));
vi.mock('../tracking/tracker', () => phone);
vi.mock('../db/database', () => ({
  db: { getFirstSync: () => ({ latitude: 35.1, longitude: 33.3 }) },
}));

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
