import * as SecureStore from 'expo-secure-store';

const KEY = 'carLink.bmw';

/** What stays on the phone, in the Keychain. `carId` is the app's car that the VIN belongs to. */
export type BmwLink = {
  clientId: string;
  refresh: string;
  vin: string;
  containerId: string;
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

export const forgetLink = () => SecureStore.deleteItemAsync(KEY);
