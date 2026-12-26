import { beforeEach, expect, it, vi } from 'vitest';
import { loadBase, paint, readStance } from './garage';
import { mainPhoto } from './mainPhoto';

const stored = new Map<string, string>();
vi.mock('expo-sqlite/kv-store', () => ({
  default: {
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
