import storage from 'expo-sqlite/kv-store';

const prefix = 'garage.';
export const selectedKey = prefix + 'v1.selection';
export const colorKey = (id: string) => prefix + 'v1.color.' + id;
export const cacheKey = prefix + 'v1.base';

/** Removes the chosen car, every chosen colour and the cached picture. */
export function deleteGarage() {
  for (const key of storage.getAllKeysSync()) {
    if (key.startsWith(prefix)) storage.removeItemSync(key);
  }
}
