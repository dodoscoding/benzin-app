import storage from 'expo-sqlite/kv-store';
import type { Text } from '../i18n';

/** How the driver's car can look on the map. The first one is for those who never chose. */
export const CAR_MARKS = [
  { mark: 'model', label: 'Üç boyutlu' },
  { mark: 'arrow', label: 'Yön oku' },
  { mark: 'photo', label: 'Kendi fotoğrafı' },
] as const satisfies readonly { mark: string; label: Text }[];
export type CarMark = (typeof CAR_MARKS)[number]['mark'];

const KEY = 'mapCar';

export function savedCarMark(): CarMark {
  let stored: string | null = null;
  try {
    stored = storage.getItemSync(KEY);
  } catch {
    // The usual one, then.
  }
  return (CAR_MARKS.find(({ mark }) => mark === stored) ?? CAR_MARKS[0]).mark;
}

/** A failure to keep the choice is only logged: the map follows anyway. */
export function chooseCarMark(mark: CarMark): CarMark {
  try {
    storage.setItemSync(KEY, mark);
  } catch {
    console.warn('Look of the car on the map not saved');
  }
  return mark;
}
