import storage from 'expo-sqlite/kv-store';

const prefix = 'garage.';
export const selectedKey = (carId: number) =>
  prefix + 'v1.selection' + (carId === 1 ? '' : '.' + carId);
export const colorKey = (id: string) => prefix + 'v1.color.' + id;
export const cacheKey = prefix + 'v1.base';

/** Removes every car's chosen picture, every chosen colour and the cached pictures. */
export function deleteGarage() {
  for (const key of storage.getAllKeysSync()) {
    if (key.startsWith(prefix)) storage.removeItemSync(key);
  }
}
