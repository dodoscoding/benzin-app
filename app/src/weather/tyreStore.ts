import storage from 'expo-sqlite/kv-store';
import type { TyreCheck } from './advice';

const PREFIX = 'tyreCheck.';

export function readTyreCheck(carId: number): TyreCheck | null {
  const text = storage.getItemSync(PREFIX + carId);
  return text ? (JSON.parse(text) as TyreCheck) : null;
}

export const saveTyreCheck = (carId: number, check: TyreCheck) =>
  storage.setItemSync(PREFIX + carId, JSON.stringify(check));

export function forgetTyreChecks() {
  for (const key of storage.getAllKeysSync())
    if (key.startsWith(PREFIX)) storage.removeItemSync(key);
}
