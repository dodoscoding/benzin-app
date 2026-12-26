import { fromByteArray, toByteArray } from 'base64-js';
import { decode, encode } from 'fast-png';
import { beforeEach, expect, it, vi } from 'vitest';
import storage from 'expo-sqlite/kv-store';
import { usualStance } from '../screens/stance';
import { loadBase, paint, readStance } from './garage';
import { cacheKey, deleteGarage, renderedPhotoKey } from './garageStore';
import * as detection from './findWheels';
import { addWheels, loadPhoto, mainPhoto } from './mainPhoto';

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

/** As useSavedPhoto asks. */
const turning = { opening: false, wheels: true };

it('saves the wheels it finds in a photo that moving.json does not have', async () => {
  const wheels = detection.findWheels(decode(toByteArray(source)), readStance(source)!);
  expect(wheels).toBeDefined();
  expect(mainPhoto(unknown, source, turning)).toHaveProperty('wheels', wheels);
  expect(await loadPhoto(unknown.id, options)).toHaveProperty('wheels', wheels);
  expect(mainPhoto(silver, source, turning)).not.toHaveProperty('wheels');
});

it('does not look for wheels unless they are asked for', () => {
  const find = vi.spyOn(detection, 'findWheels');
  expect(mainPhoto(unknown, source, { opening: false })).not.toHaveProperty('wheels');
  expect(find).not.toHaveBeenCalled();
  find.mockRestore();
});

it('saves that there are none when they cannot be found', () => {
  const empty = fromByteArray(
    encode({ data: new Uint8Array(600 * 400 * 4), width: 600, height: 400 }),
  );
  expect(mainPhoto(unknown, empty, turning)).toHaveProperty('wheels', null);
});

it('still shows the photo when looking for its wheels fails', () => {
  const find = vi.spyOn(detection, 'findWheels').mockImplementation(() => {
    throw Error('Broken');
  });
  expect(mainPhoto(unknown, source, turning)).toMatchObject({ wheels: null });
  find.mockRestore();
});

it('takes a picture that is already painted instead of painting it again', () => {
  const uri = 'data:image/png;base64,iVBORw0KGgoREADY';
  expect(mainPhoto(unknown, source, { ...turning, uri })).toMatchObject({
    uri,
    stance: readStance(source),
    wheels: expect.any(Array),
  });
  expect(JSON.parse(stored.get(renderedPhotoKey)!)).toHaveProperty('uri', uri);
});

const old = { ...unknown, uri: 'data:image/png;base64,iVBORw0KGgoOLD', stance: usualStance };
const asked = { ...options, wheels: true };
const sourceKey = cacheKey + '.' + unknown.id;

it('finds the wheels of a photo saved without them from the stored source, once', async () => {
  stored.set(renderedPhotoKey, JSON.stringify(old));
  stored.set(sourceKey, unknown.id + ':' + source);
  expect(await loadPhoto(unknown.id, options)).toEqual(old);
  const loaded = await loadPhoto(unknown.id, asked);
  expect(loaded).toEqual({ ...old, source });
  const wheels = detection.findWheels(decode(toByteArray(source)), usualStance) ?? null;
  expect(addWheels(old, source)).toEqual({ ...old, wheels });
  expect(await loadPhoto(unknown.id, asked)).toEqual({ ...old, wheels });
});

it('keeps the saved photo without wheels when the source is missing or slow', async () => {
  stored.set(renderedPhotoKey, JSON.stringify(old));
  // Without the source the old picture is all there is, even where it could be downloaded.
  expect(await loadPhoto(unknown.id, { ...asked, root: 'https://cars.test' })).toEqual(old);
  vi.useFakeTimers();
  const read = vi.spyOn(storage, 'getItemAsync');
  read.mockImplementation(async (key) =>
    key === renderedPhotoKey ? stored.get(key)! : new Promise<string>(() => {}),
  );
  const loaded = loadPhoto(unknown.id, asked);
  await vi.advanceTimersByTimeAsync(1000);
  expect(await loaded).toEqual(old);
  read.mockImplementation(async (key) => {
    if (key === renderedPhotoKey) return stored.get(key)!;
    throw Error('Unavailable');
  });
  expect(await loadPhoto(unknown.id, asked)).toEqual(old);
  read.mockRestore();
  vi.useRealTimers();
});

it('keeps the saved photo and its entry when looking for its wheels fails', () => {
  stored.set(renderedPhotoKey, JSON.stringify(old));
  expect(addWheels(old, 'unreadable')).toEqual(old);
  expect(JSON.parse(stored.get(renderedPhotoKey)!)).toEqual(old);
});
