import { fromByteArray, toByteArray } from 'base64-js';
import { decode, encode } from 'fast-png';
import { beforeEach, expect, it, vi } from 'vitest';
import storage from 'expo-sqlite/kv-store';
import { usualStance } from '../screens/stance';
import { paint, readStance } from './garage';
import { loadBase } from './loadBase';
import { cacheKey, deleteGarage, renderedPhotoKey } from './garageStore';
import * as detection from './findWheels';
import * as painting from './paintPhoto';
import { addWheels, loadPhoto, mainPhoto, preparePhoto, preparingPhoto } from './mainPhoto';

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

it('leaves a missing photo until the opening ends, then shows the chosen paint and wheels', async () => {
  expect(await mainPhoto(silver, 'unreadable', { opening: true })).toBeUndefined();
  expect(await mainPhoto(silver, source, { opening: false })).toEqual({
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
  const ready = await mainPhoto(remote, source, { opening: false });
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
  await mainPhoto(silver, source, { opening: false });
  for (const [key, value] of stored) {
    stored.set(key, JSON.stringify({ ...JSON.parse(value), stance: {} }));
  }
  expect(await loadPhoto(silver.id, options)).toMatchObject({ png: source });
});

it('never substitutes the previous car or colour, including on retry and after deletion', async () => {
  await mainPhoto(silver, source, { opening: false });
  expect(await loadPhoto(silver.id, { ...options, savedColor: '#225297' })).toHaveProperty('png');
  expect(await loadPhoto('honda-fit-2019', options)).toHaveProperty('png');
  expect(await loadPhoto(silver.id, { ...options, retry: true })).toHaveProperty('png');
  deleteGarage();
  expect(await loadPhoto(silver.id, options)).toHaveProperty('png');
});

it('paints a photo once for everyone who asks for it at the same time', async () => {
  const first = preparePhoto(silver, '');
  const second = preparePhoto(silver, '');
  expect(second).toBe(first);
  expect(preparingPhoto(silver)).toBe(first);
  expect(preparingPhoto({ ...silver, color: '#225297' })).toBeUndefined();
  expect(await first).toEqual({
    uri: 'data:image/png;base64,' + paint(source, silver.color),
    stance: readStance(source),
  });
  expect(preparingPhoto(silver)).toBeUndefined();
});

it('is still shared while it is being painted', async () => {
  let finish!: (painted: Awaited<ReturnType<typeof painting.paintPhoto>>) => void;
  const paintPhoto = vi
    .spyOn(painting, 'paintPhoto')
    .mockReturnValue(new Promise((done) => (finish = done)));
  const first = preparePhoto(silver, '');
  await vi.waitFor(() => expect(paintPhoto).toHaveBeenCalled());
  expect(preparingPhoto(silver)).toBe(first);
  finish({ png: 'painted', stance: usualStance });
  expect(await first).toMatchObject({ uri: 'data:image/png;base64,painted' });
  expect(preparingPhoto(silver)).toBeUndefined();
  paintPhoto.mockRestore();
});

/** A car that moving.json doesn't have, shown with the vitz's picture. */
const unknown = { id: 'bmw-3-series-e90-2008', color: silver.color };

/** As useSavedPhoto asks. */
const turning = { opening: false, wheels: true };

it('saves the wheels it finds in a photo that moving.json does not have', async () => {
  const wheels = detection.findWheels(decode(toByteArray(source)), readStance(source)!);
  expect(wheels).toBeDefined();
  expect(await mainPhoto(unknown, source, turning)).toHaveProperty('wheels', wheels);
  expect(await loadPhoto(unknown.id, options)).toHaveProperty('wheels', wheels);
  expect(await mainPhoto(silver, source, turning)).not.toHaveProperty('wheels');
});

it('does not look for wheels unless they are asked for', async () => {
  const find = vi.spyOn(detection, 'findWheels');
  expect(await mainPhoto(unknown, source, { opening: false })).not.toHaveProperty('wheels');
  expect(find).not.toHaveBeenCalled();
  find.mockRestore();
});

it('saves that there are none when they cannot be found', async () => {
  const empty = fromByteArray(
    encode({ data: new Uint8Array(600 * 400 * 4), width: 600, height: 400 }),
  );
  expect(await mainPhoto(unknown, empty, turning)).toHaveProperty('wheels', null);
});

it('still shows the photo when looking for its wheels fails', async () => {
  const find = vi.spyOn(detection, 'findWheels').mockImplementation(() => {
    throw Error('Broken');
  });
  expect(await mainPhoto(unknown, source, turning)).toMatchObject({ wheels: null });
  find.mockRestore();
});

it('takes a picture that is already painted instead of painting it again', async () => {
  const uri = 'data:image/png;base64,iVBORw0KGgoREADY';
  expect(await mainPhoto(unknown, source, { ...turning, uri })).toMatchObject({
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

it('prepares a car that moving.json lacks with its wheels, and saves them', async () => {
  stored.set(sourceKey, unknown.id + ':' + source);
  const wheels = detection.findWheels(decode(toByteArray(source)), readStance(source)!);
  expect(await preparePhoto(unknown, '')).toHaveProperty('wheels', wheels);
  expect(JSON.parse(stored.get(renderedPhotoKey)!)).toHaveProperty('wheels', wheels);
});

it('completes a photo saved without wheels and leaves its source out', async () => {
  stored.set(renderedPhotoKey, JSON.stringify(old));
  stored.set(sourceKey, unknown.id + ':' + source);
  const wheels = detection.findWheels(decode(toByteArray(source)), usualStance) ?? null;
  const ready = await preparePhoto(unknown, '');
  expect(ready).toEqual({ ...old, wheels });
  expect(await loadPhoto(unknown.id, asked)).toEqual({ ...old, wheels });
});

it('does not paint again what it is given already painted', async () => {
  stored.set(sourceKey, unknown.id + ':' + source);
  const uri = 'data:image/png;base64,iVBORw0KGgoREADY';
  expect(await preparePhoto(unknown, '', { uri })).toHaveProperty('uri', uri);
});

it('tells everyone who asks when the work starts, also one who joins later', async () => {
  const savedBefore: boolean[] = [];
  const told = () => void savedBefore.push(stored.has(renderedPhotoKey));
  const late = vi.fn(told);
  let joined: ReturnType<typeof preparePhoto> | undefined;
  const first = preparePhoto(silver, '', {
    onWork: () => {
      told();
      joined = preparePhoto(silver, '', { onWork: late });
    },
  });
  const second = vi.fn(told);
  expect(preparePhoto(silver, '', { onWork: second })).toBe(first);
  await first;
  expect(joined).toBe(first);
  expect(second).toHaveBeenCalledOnce();
  expect(late).toHaveBeenCalledOnce();
  // All of them before the painting that holds up the JS thread.
  expect(savedBefore).toEqual([false, false, false]);
});

it('does not tell of work for a complete saved photo or a failed load', async () => {
  const onWork = vi.fn();
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(Error('Offline')));
  await expect(preparePhoto(unknown, '', { onWork })).rejects.toThrow('Offline');
  vi.unstubAllGlobals();
  await mainPhoto(silver, source, { opening: false });
  await preparePhoto(silver, '', { onWork });
  expect(onWork).not.toHaveBeenCalled();
});

it('saves nothing for a car that is deleted or replaced while its photo loads', async () => {
  let wanted = true;
  const ready = preparePhoto(silver, '', { wanted: () => wanted, onWork: () => (wanted = false) });
  expect(await ready).toBeUndefined();
  expect(stored.has(renderedPhotoKey)).toBe(false);
});
