import { beforeEach, expect, it, vi } from 'vitest';
import { loadBase, paint, readStance } from './garage';
import { deleteGarage } from './garageStore';
import { loadPhoto, mainPhoto, preparePhoto, preparingPhoto } from './mainPhoto';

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
