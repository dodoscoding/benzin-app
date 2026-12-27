import { requireNativeModule } from 'expo';

export type CarKeys = {
  /** A new 2048-bit RSA key. Both halves are PKCS #1 in base64. */
  create: () => Promise<{ privateKey: string; publicKey: string }>;
  /** Signs base64 data with SHA-256: RSA-PSS as PS256 wants it, or PKCS #1 v1.5. In base64. */
  sign: (privateKey: string, data: string, pss: boolean) => Promise<string>;
};

// Looked up on the call, so that a build without the module still opens. iOS only.
export const carKeys = () => requireNativeModule<CarKeys>('CarKeys');
