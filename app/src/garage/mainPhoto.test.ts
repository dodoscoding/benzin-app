import { beforeEach, expect, it, vi } from 'vitest';
import { loadBase, paint, readStance } from './garage';
import { deleteGarage } from './garageStore';
import { mainPhoto } from './mainPhoto';

const stored = new Map<string, string>();
vi.mock('expo-sqlite/kv-store', () => ({
  default: {
    getAllKeysSync: () => [...stored.keys()],
    removeItemSync: (key: string) => stored.delete(key),
    getItemSync: (key: string) => stored.get(key) ?? null,
    setItemSync: (key: string, value: string) => stored.set(key, value),
  },
}));

const silver = { id: 'toyota-vitz-2018', color: '#a6b0bb' };
const source = await loadBase(silver.id, '', new AbortController().signal);

beforeEach(() => {
  stored.clear();
});

it('leaves a missing photo until the opening ends, then shows the chosen paint and wheels', () => {
  expect(mainPhoto(silver, source, { opening: true })).toBeUndefined();
  expect(mainPhoto(silver, source, { opening: false })).toEqual({
    uri: 'data:image/png;base64,' + paint(source, silver.color),
    stance: readStance(source),
  });
});

it('restores the rendered car and wheel positions on a fresh launch without decoding the PNG', async () => {
  const ready = mainPhoto(silver, source, { opening: false });
  vi.resetModules();
  const nextLaunch = await import('./mainPhoto');
  expect(nextLaunch.mainPhoto(silver, 'unreadable', { opening: true })).toEqual(ready);
});

it('ignores a damaged wheel position rather than crashing the road scene', () => {
  mainPhoto(silver, source, { opening: false });
  for (const [key, value] of stored) {
    stored.set(key, JSON.stringify({ ...JSON.parse(value), stance: {} }));
  }
  expect(mainPhoto(silver, source, { opening: true })).toBeUndefined();
});

it('never substitutes the previous car or colour, including on retry and after deletion', () => {
  mainPhoto(silver, source, { opening: false });
  const opening = { opening: true };
  expect(mainPhoto({ ...silver, color: '#225297' }, source, opening)).toBeUndefined();
  expect(mainPhoto({ ...silver, id: 'honda-fit-2019' }, source, opening)).toBeUndefined();
  expect(mainPhoto(silver, source, { ...opening, retry: true })).toBeUndefined();
  deleteGarage();
  expect(mainPhoto(silver, source, opening)).toBeUndefined();
});
