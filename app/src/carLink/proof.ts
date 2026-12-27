import {
  CryptoDigestAlgorithm,
  CryptoEncoding,
  digestStringAsync,
  getRandomBytes,
} from 'expo-crypto';

/** Shows a maker that the app that finishes a sign-in is the one that started it (PKCE, S256). */
export type Proof = { verifier: string; challenge: string };

export const randomText = () =>
  Array.from(getRandomBytes(32), (b) => b.toString(16).padStart(2, '0')).join('');

export async function newProof(): Promise<Proof> {
  const verifier = randomText();
  const hash = await digestStringAsync(CryptoDigestAlgorithm.SHA256, verifier, {
    encoding: CryptoEncoding.BASE64,
  });
  const challenge = hash.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return { verifier, challenge };
}
