/**
 * A certificate that the phone signs for its own key, as makers' sites ask for one to know the
 * key by. DER, written out by hand because iOS can't make certificates.
 */
type Bytes = number[];

export const fromBase64 = (text: string): Bytes => Array.from(atob(text), (c) => c.charCodeAt(0));
export const toBase64 = (bytes: Bytes) => btoa(bytes.map((b) => String.fromCharCode(b)).join(''));

const ascii = (text: string): Bytes => Array.from(text, (c) => c.charCodeAt(0));

function der(tag: number, ...parts: Bytes[]): Bytes {
  const body = parts.flat();
  const size = body.length;
  const length = size < 128 ? [size] : size < 256 ? [0x81, size] : [0x82, size >> 8, size & 255];
  return [tag, ...length, ...body];
}
const sequence = (...parts: Bytes[]) => der(0x30, ...parts);
const bits = (body: Bytes) => der(0x03, [0], body);
const object = (...bytes: Bytes) => der(0x06, bytes);
const NULL = der(0x05);

const RSA = sequence(object(0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01), NULL);
const SHA256_WITH_RSA = sequence(
  object(0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x0b),
  NULL,
);
const COMMON_NAME = object(0x55, 0x04, 0x03);
/** Critical, and an empty value: not the certificate of an authority. */
const NO_AUTHORITY = sequence(object(0x55, 0x1d, 0x13), der(0x01, [0xff]), der(0x04, sequence()));

const utcTime = (time: number) =>
  der(0x17, ascii(new Date(time).toISOString().slice(2, 19).replace(/[-T:]/g, '') + 'Z'));

/** `sign` gets and gives base64: PKCS #1 v1.5 with SHA-256. Valid from shortly before `from`. */
export async function certificateFor(
  publicKey: string,
  serial: Bytes,
  from: number,
  until: number,
  sign: (data: string) => Promise<string>,
): Promise<string> {
  const name = sequence(der(0x31, sequence(COMMON_NAME, der(0x0c, ascii('FueLLog')))));
  const content = sequence(
    der(0xa0, der(0x02, [2])),
    // The leading 1 keeps it positive and never empty.
    der(0x02, [1, ...serial]),
    SHA256_WITH_RSA,
    name,
    sequence(utcTime(from - 5 * 60_000), utcTime(until)),
    name,
    sequence(RSA, bits(fromBase64(publicKey))),
    der(0xa3, sequence(NO_AUTHORITY)),
  );
  const signature = fromBase64(await sign(toBase64(content)));
  const text = toBase64(sequence(content, SHA256_WITH_RSA, bits(signature)));
  const lines = text.match(/.{1,64}/g)!.join('\n');
  return `-----BEGIN CERTIFICATE-----\n${lines}\n-----END CERTIFICATE-----\n`;
}

/** The two numbers of a PKCS #1 public key, as a JWK holds them. */
export function publicNumbers(publicKey: string): { n: string; e: string } {
  const bytes = fromBase64(publicKey);
  let at = 0;
  const open = () => {
    at++;
    let size = bytes[at++]!;
    if (size > 127) {
      const count = size & 127;
      size = 0;
      for (let i = 0; i < count; i++) size = size * 256 + bytes[at++]!;
    }
    return size;
  };
  open();
  const next = () => {
    const size = open();
    const number = bytes.slice(at, (at += size));
    return urlSafe(toBase64(number[0] === 0 ? number.slice(1) : number));
  };
  return { n: next(), e: next() };
}

export const urlSafe = (base64: string) =>
  base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
