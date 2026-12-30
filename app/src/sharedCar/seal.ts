import {
  AESEncryptionKey,
  AESSealedData,
  aesDecryptAsync,
  aesEncryptAsync,
  getRandomBytes,
} from 'expo-crypto';

const hex = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

/** 32 hex digits that nobody can guess. */
export const randomId = () => hex(getRandomBytes(16));
export const newKey = () => hex(getRandomBytes(32));

/** Locks a text with the car's key, which only the phones of its drivers have. */
export async function seal(text: string, key: string): Promise<string> {
  const sealed = await aesEncryptAsync(
    new TextEncoder().encode(text),
    await AESEncryptionKey.import(key, 'hex'),
  );
  return sealed.combined('base64');
}

/** Throws when it was locked with another key or changed on the way. */
export async function unseal(sealed: string, key: string): Promise<string> {
  const bytes = await aesDecryptAsync(
    AESSealedData.fromCombined(sealed),
    await AESEncryptionKey.import(key, 'hex'),
  );
  return new TextDecoder().decode(bytes);
}
