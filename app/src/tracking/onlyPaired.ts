import Storage from 'expo-sqlite/kv-store';

/** Set while only drives in a paired car are kept, so none on a bus or in a friend's car. */
const KEY = 'onlyPairedCars';

/** A choice that can't be read must not lose a drive. */
export function onlyPaired(): boolean {
  try {
    return Storage.getItemSync(KEY) !== null;
  } catch (error) {
    console.warn('Choice of drives not read', error);
    return false;
  }
}

export function setOnlyPaired(only: boolean): void {
  if (only) Storage.setItemSync(KEY, '1');
  else Storage.removeItemSync(KEY);
}
