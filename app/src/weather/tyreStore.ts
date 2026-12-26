import storage from 'expo-sqlite/kv-store';
import { upgradeTyres, type Tyres } from './advice';

const PREFIX = 'tyreCheck.';

export function readTyres(carId: number): Tyres {
  const text = storage.getItemSync(PREFIX + carId);
  return text ? upgradeTyres(JSON.parse(text)) : {};
}

export const saveTyres = (carId: number, tyres: Tyres) =>
  storage.setItemSync(PREFIX + carId, JSON.stringify(tyres));

export function forgetTyreChecks() {
  for (const key of storage.getAllKeysSync())
    if (key.startsWith(PREFIX)) storage.removeItemSync(key);
}
