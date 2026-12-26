import { fromByteArray, toByteArray } from 'base64-js';
import { decode, encode } from 'fast-png';
import { beforeEach, expect, it, vi } from 'vitest';
import { usualStance } from '../screens/stance';
import { loadBase, paint, readStance } from './garage';
import { cacheKey, deleteGarage, renderedPhotoKey } from './garageStore';
import { findWheels } from './findWheels';
import { loadPhoto, mainPhoto } from './mainPhoto';

const stored = new Map<string, string>();
vi.mock('expo-sqlite/kv-store', () => ({
  default: {
    getAllKeysSync: () => [...stored.keys()],
    removeItemSync: (key: string) => stored.delete(key),
    getItemAsync: async (key: string) => stored.get(key) ?? null,
    setItemSync: (key: string, value: string) => stored.set(key, value),
  },
}));

const silver = { id: 'toyota-vitz-2018', color: '#a6b0bb' };
const source = await loadBase(silver.id, '', new AbortController().signal);

beforeEach(() => {
  stored.clear();
});

it('leaves a missing photo until the opening ends, then shows the chosen paint and wheels', () => {
  expect(mainPhoto(silver, 'unreadable', { opening: true })).toBeUndefined();
  expect(mainPhoto(silver, source, { opening: false })).toEqual({
    uri: 'data:image/png;base64,' + paint(source, silver.color),
    stance: readStance(source),
  });
});

const options = {
  savedColor: silver.color,
  root: '',
  signal: new AbortController().signal,
  retry: false,
};

it('restores the rendered car and wheels offline even if the source was never saved', async () => {
  const remote = { id: 'bmw-3-series-e90-2008', color: silver.color };
  const ready = mainPhoto(remote, source, { opening: false });
  vi.resetModules();
  const nextLaunch = await import('./mainPhoto');
  const fetcher = vi.fn().mockRejectedValue(Error('Offline'));
  vi.stubGlobal('fetch', fetcher);
  try {
    expect(await nextLaunch.loadPhoto(remote.id, options)).toEqual({ ...remote, ...ready });
    expect(fetcher).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});

it('falls back to the source if a damaged wheel position would break the road scene', async () => {
  mainPhoto(silver, source, { opening: false });
  for (const [key, value] of stored) {
    stored.set(key, JSON.stringify({ ...JSON.parse(value), stance: {} }));
  }
  expect(await loadPhoto(silver.id, options)).toMatchObject({ png: source });
});

it('never substitutes the previous car or colour, including on retry and after deletion', async () => {
  mainPhoto(silver, source, { opening: false });
  expect(await loadPhoto(silver.id, { ...options, savedColor: '#225297' })).toHaveProperty('png');
  expect(await loadPhoto('honda-fit-2019', options)).toHaveProperty('png');
  expect(await loadPhoto(silver.id, { ...options, retry: true })).toHaveProperty('png');
  deleteGarage();
  expect(await loadPhoto(silver.id, options)).toHaveProperty('png');
});

/** A car that moving.json doesn't have, shown with the vitz's picture. */
const unknown = { id: 'bmw-3-series-e90-2008', color: silver.color };

it('saves the wheels it finds in a photo that moving.json does not have', async () => {
  const wheels = findWheels(decode(toByteArray(source)), readStance(source)!);
  expect(wheels).toBeDefined();
  expect(mainPhoto(unknown, source, { opening: false })).toHaveProperty('wheels', wheels);
  expect(await loadPhoto(unknown.id, options)).toHaveProperty('wheels', wheels);
  expect(mainPhoto(silver, source, { opening: false })).not.toHaveProperty('wheels');
});

it('saves that there are none when they cannot be found', () => {
  const empty = fromByteArray(
    encode({ data: new Uint8Array(600 * 400 * 4), width: 600, height: 400 }),
  );
  expect(mainPhoto(unknown, empty, { opening: false })).toHaveProperty('wheels', null);
});

it('paints a photo saved without wheels again if they are asked for and the source is there', async () => {
  const saved = { ...unknown, uri: 'data:image/png;base64,iVBORw0KGgoOLD', stance: usualStance };
  stored.set(renderedPhotoKey, JSON.stringify(saved));
  const asked = { ...options, wheels: true };
  // Without the source the old picture is all there is.
  expect(await loadPhoto(unknown.id, { ...asked, root: 'https://cars.test' })).toEqual(saved);
  stored.set(cacheKey + '.' + unknown.id, unknown.id + ':' + source);
  expect(await loadPhoto(unknown.id, options)).toEqual(saved);
  expect(await loadPhoto(unknown.id, asked)).toEqual({ id: unknown.id, png: source, cached: true });
});
