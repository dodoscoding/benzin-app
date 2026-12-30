/** The few requests to Firebase, without its SDK, which would need native code. */
import * as SecureStore from 'expo-secure-store';
import type { SharingConfig } from './config';

/** The database's rules refuse this phone: it was removed, or the invitation is used up. */
export class Denied extends Error {}
/** Firebase no longer knows this phone, so nothing that was shared with it can be reached. */
export class AccountLost extends Error {}

/** An account without a name, an address or a password. It only tells the phones apart. */
const ACCOUNT = 'sharedCar.account';
const TIMEOUT_MS = 30_000;
/** A slow connection. 5 million characters once took 108 seconds, which is 46 a millisecond. */
const CHARACTERS_PER_MS = 15;
export const timeoutFor = (characters: number) => TIMEOUT_MS + characters / CHARACTERS_PER_MS;
/** A token is renewed this long before it ends. */
const SPARE_MS = 5 * 60_000;

type Session = { uid: string; token: string; until: number };
let session: Session | undefined;
let signingIn: Promise<Session> | undefined;

async function request(url: string, init?: RequestInit, expected = 0): Promise<{ ok: boolean; body: any }> {
  const stop = new AbortController();
  const timer = setTimeout(
    () => stop.abort(),
    timeoutFor(Math.max(expected, String(init?.body ?? '').length)),
  );
  try {
    const response = await fetch(url, { ...init, signal: stop.signal });
    const body = await response.json().catch(() => null);
    if (response.status >= 500) throw Error(`Firebase answered ${response.status}`);
    return { ok: response.ok, body };
  } finally {
    clearTimeout(timer);
  }
}

const post = (url: string, type: string, body: string) =>
  request(url, { method: 'POST', headers: { 'Content-Type': type }, body });

const LOST = /TOKEN_EXPIRED|USER_NOT_FOUND|USER_DISABLED|INVALID_REFRESH_TOKEN/;

async function open({ key }: SharingConfig): Promise<Session> {
  const kept = await SecureStore.getItemAsync(ACCOUNT);
  const { ok, body } = kept
    ? await post(
        `https://securetoken.googleapis.com/v1/token?key=${key}`,
        'application/x-www-form-urlencoded',
        `grant_type=refresh_token&refresh_token=${encodeURIComponent(kept)}`,
      )
    : await post(
        `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${key}`,
        'application/json',
        '{"returnSecureToken":true}',
      );
  if (!ok) {
    const why = String(body?.error?.message);
    if (kept && LOST.test(why)) {
      await forgetAccount();
      throw new AccountLost(why);
    }
    throw Error(`Not signed in: ${why}`);
  }
  // The two services spell the same answer differently.
  const refresh = body.refresh_token ?? body.refreshToken;
  // Readable while the phone is locked in a pocket, as a drive ends then.
  await SecureStore.setItemAsync(ACCOUNT, refresh, {
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
  });
  return {
    uid: body.user_id ?? body.localId,
    token: body.id_token ?? body.idToken,
    until: Date.now() + Number(body.expires_in ?? body.expiresIn) * 1000 - SPARE_MS,
  };
}

export async function signIn(config: SharingConfig): Promise<Session> {
  if (session && Date.now() < session.until) return session;
  signingIn ??= open(config).finally(() => {
    signingIn = undefined;
  });
  return (session = await signingIn);
}

export async function forgetAccount() {
  session = undefined;
  await SecureStore.deleteItemAsync(ACCOUNT);
}

/** One request for a path in the database. */
async function ask(
  config: SharingConfig,
  path: string,
  method: string,
  value?: object,
  expected?: number,
  order = '',
) {
  const { token } = await signIn(config);
  // Only the emulator's address has a query of its own.
  const [host, query] = config.url.split('?');
  const at = `${host.replace(/\/$/, '')}/${path}.json?${query ? query + '&' : ''}auth=${token}${order}`;
  const { ok, body } = await request(
    at,
    { method, ...(value && { body: JSON.stringify(value) }) },
    expected,
  );
  if (ok) return body;
  if (/permission.denied/i.test(String(body?.error))) throw new Denied(path);
  if (/auth|token/i.test(String(body?.error))) session = undefined; // the next try signs in anew
  throw Error(`Firebase refused: ${body?.error}`);
}

/** `expected` is how many characters may come, which a slow connection gets the time for. */
export const read = <T>(
  config: SharingConfig,
  path: string,
  expected?: number,
): Promise<T | null> => ask(config, 'cars/' + path, 'GET', undefined, expected);
/** Changes every path in `values` or none. null deletes. */
export const change = (config: SharingConfig, share: string, values: object) =>
  ask(config, 'cars/' + share, 'PATCH', values);
export const erase = (config: SharingConfig, share: string) =>
  ask(config, 'cars/' + share, 'DELETE');

/** The same for where phones that know a car's Bluetooth find each other (doors.ts). */
export const readDoor = <T>(config: SharingConfig, path: string): Promise<T | null> =>
  ask(config, 'doors/' + path, 'GET');
export const changeDoor = (config: SharingConfig, tag: string, values: object) =>
  ask(config, 'doors/' + tag, 'PATCH', values);

/** The same for what drivers mark on the map (reports/cloud.ts). The latest `most` of them. */
export const readReports = <T>(config: SharingConfig, most: number): Promise<T | null> =>
  ask(
    config,
    'reports',
    'GET',
    undefined,
    undefined,
    `&orderBy=${encodeURIComponent('"at"')}&limitToLast=${most}`,
  );
export const changeReports = (config: SharingConfig, values: object) =>
  ask(config, '', 'PATCH', values);
