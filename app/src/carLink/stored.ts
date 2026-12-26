import * as SecureStore from 'expo-secure-store';

const KEY = 'carLink.bmw';

/** What stays on the phone, in the Keychain. `carId` is the app's car that the VIN belongs to. */
export type BmwLink = {
  clientId: string;
  refresh: string;
  vin: string;
  containerId: string;
  /** Missing when the container asks for the fuel only. */
  keys?: 2;
  carId: number;
};

export async function readLink(): Promise<BmwLink | null> {
  const text = await SecureStore.getItemAsync(KEY);
  return text ? (JSON.parse(text) as BmwLink) : null;
}

export const saveLink = (link: BmwLink) =>
  SecureStore.setItemAsync(KEY, JSON.stringify(link), {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });

let era = 0;
/** Changes when the link is removed, so that a reading under way doesn't save it back. */
export const linkEra = () => era;

export function forgetLink() {
  era++;
  return SecureStore.deleteItemAsync(KEY);
}
