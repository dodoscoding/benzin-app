import { beforeEach, expect, it, vi } from 'vitest';
import { foundPlaces, searchPlaces } from './search';

const apple = vi.hoisted(() => ({ search: vi.fn() }));
vi.mock('../../modules/place-search', () => ({ placeSearch: apple }));

const NEAR = { latitude: 35.3341, longitude: 33.3187 };
beforeEach(() => {
  apple.search.mockReset().mockResolvedValue([]);
});

it('sends the text with a rounded area, never the place on the map', async () => {
  await searchPlaces('  Girne Kalesi ', NEAR);
  expect(apple.search.mock.calls).toEqual([['Girne Kalesi', 35, 33, 2]]);
});

it('sends nothing for an empty text', async () => {
  expect(await searchPlaces('  ', NEAR)).toEqual([]);
  expect(apple.search).not.toHaveBeenCalled();
});

it('says when Apple can’t be reached', async () => {
  apple.search.mockRejectedValue(new Error('offline'));
  await expect(searchPlaces('Girne', NEAR)).rejects.toThrow('offline');
});

it('shows each place once, without its name in the address', () => {
  const castle = { name: 'Kale', address: 'Kale, Girne, Kıbrıs', ...NEAR };
  expect(
    foundPlaces([
      castle,
      { ...castle, latitude: NEAR.latitude + 0.00001 },
      { ...castle, latitude: 35 },
      { ...castle, name: '' },
      { ...castle, name: 'Liman', address: 'Girne' },
    ]),
  ).toEqual([
    { ...NEAR, name: 'Kale', address: 'Girne, Kıbrıs' },
    { ...NEAR, latitude: 35, name: 'Kale', address: 'Girne, Kıbrıs' },
    { ...NEAR, name: 'Kale, Girne, Kıbrıs', address: '' },
    { ...NEAR, name: 'Liman', address: 'Girne' },
  ]);
});
