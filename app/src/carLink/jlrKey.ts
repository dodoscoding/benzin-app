/**
 * The key that Jaguar Land Rover knows this phone by. It has a place of its own in the Keychain:
 * it is made before there is an account, and JLR allows one per owner, so two cars share it.
 */
import { getRandomBytes } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { carKeys } from '../../modules/car-keys';
import { certificateFor } from './certificate';

export type JlrKey = {
  privateKey: string;
  publicKey: string;
  /** Public. The owner gives it to JLR's site. */
  certificate: string;
  until: number;
};

const PLACE = 'carLink.jlrKey';
const YEAR = 365 * 24 * 60 * 60_000;

export async function readJlrKey(): Promise<JlrKey | null> {
  const text = await SecureStore.getItemAsync(PLACE);
  const key = text ? (JSON.parse(text) as JlrKey) : null;
  return key && key.until > Date.now() ? key : null;
}

/** The key, made on the first call and again once its certificate has run out. */
export async function jlrKey(): Promise<JlrKey> {
  const kept = await readJlrKey();
  if (kept) return kept;
  const { privateKey, publicKey } = await carKeys().create();
  const now = Date.now();
  const until = now + YEAR;
  const certificate = await certificateFor(
    publicKey,
    Array.from(getRandomBytes(15)),
    now,
    until,
    (data) => carKeys().sign(privateKey, data, false),
  );
  const key = { privateKey, publicKey, certificate, until };
  await SecureStore.setItemAsync(PLACE, JSON.stringify(key), {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
  return key;
}

export const forgetJlrKey = () => SecureStore.deleteItemAsync(PLACE);
