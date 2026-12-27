import {
  constants,
  createHash,
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  randomBytes,
  sign,
  verify,
  X509Certificate,
} from 'node:crypto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const chain = new Map<string, string>();
vi.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 1,
  getItemAsync: async (key: string) => chain.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void chain.set(key, value),
  deleteItemAsync: async (key: string) => void chain.delete(key),
}));
vi.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'sha256' },
  CryptoEncoding: { BASE64: 'base64' },
  getRandomBytes: (size: number) => new Uint8Array(randomBytes(size)),
  digestStringAsync: async (_: string, text: string) =>
    createHash('sha256').update(text).digest('base64'),
}));
const pss = { padding: constants.RSA_PKCS1_PSS_PADDING, saltLength: 32 };
// Does what iOS does in CarKeysModule.swift.
vi.mock('../../modules/car-keys', () => ({
  carKeys: () => ({
    create: async () => {
      const pair = generateKeyPairSync('rsa', { modulusLength: 2048 });
      const out = { type: 'pkcs1', format: 'der' } as const;
      return {
        privateKey: pair.privateKey.export(out).toString('base64'),
        publicKey: pair.publicKey.export(out).toString('base64'),
      };
    },
    sign: async (key: string, data: string, isPss: boolean) => {
      const own = createPrivateKey({
        key: Buffer.from(key, 'base64'),
        type: 'pkcs1',
        format: 'der',
      });
      const signer = isPss ? { key: own, ...pss } : own;
      return sign('sha256', Buffer.from(data, 'base64'), signer).toString('base64');
    },
  }),
}));

const { finishJlr, jlrData, refreshJlr, startJlr } = await import('./jlr');
const { jlrKey } = await import('./jlrKey');

const AT = '2026-12-20T10:00:00Z';
const proof = { verifier: 'verifier', challenge: 'challenge' };
const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
const access = `${part({})}.${part({ vehicles: ['SAL1', 'SAL2'] })}.x`;

function server(...answers: (object | number)[]) {
  const send = vi.fn(async (_url: string, _config?: RequestInit) => {
    const next = answers.shift()!;
    return typeof next === 'number' ? new Response('{}', { status: next }) : Response.json(next);
  });
  vi.stubGlobal('fetch', send);
  return send;
}

/** The claims, only if the signature is that of the key. */
async function claims(token: string) {
  const [head, body, signature] = token.split('.') as [string, string, string];
  const key = createPublicKey((await jlrKey()).certificate);
  const right = verify(
    'sha256',
    Buffer.from(head + '.' + body),
    { key, ...pss },
    Buffer.from(signature, 'base64url'),
  );
  expect(right).toBe(true);
  const read = (text: string) => JSON.parse(Buffer.from(text, 'base64url').toString());
  return { head: read(head), body: read(body) };
}

beforeEach(async () => {
  chain.clear();
  await jlrKey();
});
afterEach(() => vi.unstubAllGlobals());

it('makes a certificate for a year that its own key signed, and keeps it', async () => {
  const key = await jlrKey();
  const certificate = new X509Certificate(key.certificate);
  expect(certificate.verify(certificate.publicKey)).toBe(true);
  expect(certificate.subject).toBe('CN=FueLLog');
  expect(certificate.ca).toBe(false);
  expect(Math.abs(Date.parse(certificate.validTo) - key.until)).toBeLessThan(1000);
  expect(Date.parse(certificate.validFrom)).toBeLessThan(Date.now());
  expect(await jlrKey()).toEqual(key);
  expect(key.certificate).not.toContain('PRIVATE');
});

it('signs in without a secret, and finds the cars in the token', async () => {
  const url = 'https://auth.jlr-vcdp.com/device?code=U';
  const send = server(
    { device_code: 'd', user_code: 'U', verification_uri_complete: url },
    { access_token: access, refresh_token: 'r' },
  );
  const login = await startJlr('dsas-1', proof);
  expect(login).toEqual({ url, code: 'U', deviceCode: 'd' });
  expect(send.mock.calls[0]![1]!.body).not.toContain('verifier');
  const sent = new URLSearchParams(String(send.mock.calls[0]![1]!.body));
  expect((await claims(sent.get('client_assertion')!)).body).toMatchObject({ iss: 'dsas-1' });

  const tokens = await finishJlr('dsas-1', login.deviceCode, proof);
  expect(tokens).toEqual({ access, refresh: 'r', vins: ['SAL1', 'SAL2'] });
  const headers = send.mock.calls[1]![1]!.headers as Record<string, string>;
  const { head, body } = await claims(headers.DPoP!);
  expect(body).toMatchObject({ htm: 'POST', htu: send.mock.calls[1]![0] });
  const { n, e } = createPublicKey((await jlrKey()).certificate).export({ format: 'jwk' });
  expect(head).toEqual({ alg: 'PS256', typ: 'dpop+jwt', jwk: { kty: 'RSA', n, e } });
});

it('refuses a sign-in page that is not JLR’s', async () => {
  server({ device_code: 'd', verification_uri: 'https://jlr.com.example.org/' });
  await expect(startJlr('dsas-1', proof)).rejects.toThrow();
});

it('keeps the refresh token when JLR sends no new one', async () => {
  server({ access_token: access });
  expect((await refreshJlr('dsas-1', 'old')).refresh).toBe('old');
});

const status = (level: unknown, pressure: unknown) => {
  const side = { Tire: { Pressure: pressure } };
  const row = { Wheel: { Left: side, Right: side } };
  return {
    timestamp: AT,
    Vehicle: {
      Powertrain: { FuelSystem: { RelativeLevel: level } },
      Chassis: { Axle: { Row1: row, Row2: row } },
    },
  };
};

it('reads the level and the tyres, in hPa or kPa, with a proof for the token', async () => {
  for (const [pressure, bar] of [
    [2430, 2.43],
    ['243', 2.43],
  ] as const) {
    const send = server(status('62', pressure));
    const { fuel, tyres } = await jlrData('token', 'SAL1');
    expect(fuel).toEqual({ level: 0.62, time: Date.parse(AT) });
    expect(tyres!.pressures.rearLeft).toBeCloseTo(bar, 3);
    const headers = send.mock.calls[0]![1]!.headers as Record<string, string>;
    const ath = createHash('sha256').update('token').digest('base64url');
    expect((await claims(headers.DPoP!)).body).toMatchObject({ htm: 'GET', ath });
  }
});

it('takes an unset value for nothing', async () => {
  server(status(62, -1));
  expect((await jlrData('a', 'V')).tyres).toBeNull();
  server(status(0, -1));
  await expect(jlrData('a', 'V')).rejects.toThrow(/bildirmiyor/);
});
