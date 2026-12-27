import storage from 'expo-sqlite/kv-store';
import { upgradeTyres, type Tyres } from './advice';

const PREFIX = 'tyreCheck.';

export function readTyres(carId: number): Tyres {
  const text = storage.getItemSync(PREFIX + carId);
  return text ? upgradeTyres(JSON.parse(text)) : {};
}

export const saveTyres = (carId: number, tyres: Tyres) =>
  storage.setItemSync(PREFIX + carId, JSON.stringify(tyres));

/**
 * Adds the temperature to the measurement taken at `time`, once it has been fetched, so that saving
 * doesn't wait for it. The tyres are read again only then: nothing saved or deleted meanwhile is
 * overwritten. Gives the tyres as they were saved, or nothing.
 */
export async function addTemperature(
  carId: number,
  time: number,
  temperature: () => Promise<number | null | undefined>,
): Promise<Tyres | undefined> {
  try {
    const degrees = await temperature();
    if (degrees === null || degrees === undefined) return;
    const { label, measured } = readTyres(carId);
    if (measured?.time !== time) return;
    const next = { label, measured: { ...measured, temperature: degrees } };
    saveTyres(carId, next);
    return next;
  } catch (error) {
    console.warn('Tyre temperature not added', error);
  }
}

export function forgetTyreChecks() {
  for (const key of storage.getAllKeysSync())
    if (key.startsWith(PREFIX)) storage.removeItemSync(key);
}
