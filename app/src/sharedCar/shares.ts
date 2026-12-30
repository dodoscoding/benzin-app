/** Which cars are shared, and what this phone needs to reach them. */
import * as SecureStore from 'expo-secure-store';
import storage from 'expo-sqlite/kv-store';

export type Share = {
  /** The place of the car in the database. */
  id: string;
  owner: boolean;
  /** The invitation, until the database has accepted it. */
  invitation?: string;
  /** The owner has removed this phone, or the invitation was no longer good. */
  ended?: boolean;
  /** What was last read of each other phone, and what this one last sent. */
  seen: Record<string, number>;
  sent?: string;
  /** For the owner: whom each invitation was for. Stays on this phone. */
  names: Record<string, string>;
};
/** A share this phone has left, until the database knows it. */
export type Left = { id: string; owner: boolean };

const SHARES = 'sharedCar.shares';
const LEFT = 'sharedCar.left';
const keyPlace = (carId: number) => 'sharedCar.key.' + carId;

const readShares = (): Record<string, Share> => JSON.parse(storage.getItemSync(SHARES) ?? '{}');
const writeShares = (shares: Record<string, Share>) =>
  storage.setItemSync(SHARES, JSON.stringify(shares));

export const shareOf = (carId: number): Share | undefined => readShares()[carId];
export const sharedCars = (): number[] => Object.keys(readShares()).map(Number);

export const keyOf = (carId: number) => SecureStore.getItemAsync(keyPlace(carId));

export async function addShare(carId: number, share: Share, key: string) {
  await SecureStore.setItemAsync(keyPlace(carId), key, {
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
  });
  writeShares({ ...readShares(), [carId]: share });
}

/** Only while the car still has this share: it may have been left while the network answered. */
export function updateShare(carId: number, id: string, values: Partial<Share>): boolean {
  const shares = readShares();
  if (shares[carId]?.id !== id) return false;
  writeShares({ ...shares, [carId]: { ...shares[carId], ...values } });
  return true;
}

export const leftShares = (): Left[] => JSON.parse(storage.getItemSync(LEFT) ?? '[]');
export const setLeft = (left: Left[]) => storage.setItemSync(LEFT, JSON.stringify(left));

/** Stops at once on this phone. The database hears of it with the next sync. */
export async function dropShare(carId: number) {
  const { [carId]: share, ...others } = readShares();
  if (!share) return;
  if (!share.ended) setLeft([...leftShares(), { id: share.id, owner: share.owner }]);
  writeShares(others);
  await SecureStore.deleteItemAsync(keyPlace(carId));
}
