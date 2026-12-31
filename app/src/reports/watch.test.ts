/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Phones with the app's real code and the real rules on Firebase's emulator, as in
 * sharedCar/sync.test.ts, which says how to start it. Without it these are skipped.
 */
const HOST = process.env.FIREBASE_DATABASE_EMULATOR_HOST;
const SPACE = 'fuellog-reports';
type Phone = { uid: string; kept: Map<string, string>; keychain: Map<string, string> };
let phone: Phone;

const told = vi.hoisted(() => ({
  reportNotSent: vi.fn(),
  reportTooSoon: vi.fn(),
  warnAhead: vi.fn(),
  accountLost: vi.fn(),
}));
vi.mock('../popup/results', () => told);
vi.mock('../stations/notifications', () => told);
vi.mock('../sharedCar/sync', () => told);
vi.mock('./open', () => ({ REPORTS_OPEN: true }));
vi.mock('../sharedCar/config', () => ({
  sharingConfig: () => ({ url: `http://${HOST}/?ns=${SPACE}`, key: 'key' }),
}));
vi.mock('../sharedCar/seal', async () => {
  const { randomBytes } = await import('node:crypto');
  return { randomId: () => randomBytes(16).toString('hex') };
});
vi.mock('expo-sqlite/kv-store', () => ({
  default: {
    getItemSync: (key: string) => phone.kept.get(key) ?? null,
    setItemSync: (key: string, value: string) => void phone.kept.set(key, value),
    removeItemSync: (key: string) => void phone.kept.delete(key),
  },
}));
vi.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 0,
  getItemAsync: async (key: string) => phone.keychain.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void phone.keychain.set(key, value),
  deleteItemAsync: async (key: string) => void phone.keychain.delete(key),
}));

function tokenOf(uid: string) {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  return `${part({ alg: 'none', typ: 'JWT' })}.${part({
    sub: uid,
    user_id: uid,
    iat: now,
    exp: now + 3600,
    aud: SPACE,
    iss: `https://securetoken.google.com/${SPACE}`,
    firebase: { sign_in_provider: 'anonymous', identities: {} },
  })}.`;
}
const network = globalThis.fetch;
vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
  if (!/googleapis/.test(url)) return network(url, init);
  const { uid } = phone;
  return Response.json({
    localId: uid,
    idToken: tokenOf(uid),
    refreshToken: uid,
    expiresIn: '3600',
  });
});
/** The database as it is, past the rules. */
const raw = async (path: string, init?: RequestInit) =>
  (
    await network(`http://${HOST}/${path}.json?ns=${SPACE}`, {
      ...init,
      headers: { Authorization: 'Bearer owner' },
    })
  ).json();

const HERE = { latitude: 35.2, longitude: 33.3 };
const people = new Map<string, Phone>();
async function on(uid: string) {
  if (!people.has(uid)) people.set(uid, { uid, kept: new Map(), keychain: new Map() });
  phone = people.get(uid)!;
  vi.resetModules();
  const watch = await import('./watch');
  const cloud = await import('../sharedCar/cloud');
  watch.answerReports(true);
  await watch.refreshReports();
  return { ...watch, ...cloud };
}
const config = { url: `http://${HOST}/?ns=${SPACE}`, key: 'key' };
async function mark(uid: string, kind: 'check' | 'speed' = 'check', at = HERE) {
  const app = await on(uid);
  app.propose(at);
  await app.settle(kind);
  return app;
}

describe.skipIf(!HOST)('reports', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    people.clear();
    for (const path of ['reports', 'reporters', 'votes']) await raw(path, { method: 'DELETE' });
    const rules = readFileSync(new URL('../../../firebase/database.rules.json', import.meta.url));
    expect(await raw('.settings/rules', { method: 'PUT', body: rules })).toEqual({ status: 'ok' });
  });
  afterEach(() => vi.restoreAllMocks());

  it('reach everyone, without saying who sent them', async () => {
    await mark('ali', 'speed');
    const app = await on('veli');
    expect(app.watched().reports).toMatchObject([{ ...HERE, kind: 'speed', yes: 0, no: 0 }]);
    expect(JSON.stringify(await app.readReports(config, 200))).not.toContain('ali');
    for (const path of ['reporters', 'votes', 'reports', 'reporters/ali'])
      await expect(app.readDoor(config, '../' + path)).rejects.toThrow();
    await expect(app.readReports(config, 1000)).rejects.toThrow(app.Denied);
  });

  it('are taken once a minute from each phone, and only from Cyprus', async () => {
    await mark('ali');
    await mark('ali', 'check', { latitude: 35.3, longitude: 33.3 });
    expect(told.reportNotSent).toHaveBeenCalledOnce();
    await mark('veli', 'check', { latitude: 41, longitude: 29 });
    expect(told.reportNotSent).toHaveBeenCalledTimes(2);
    expect(Object.keys(await raw('reports'))).toHaveLength(1);
  });

  it('are confirmed by another who marks the same place, and go after two who say no', async () => {
    await mark('ali');
    await mark('veli');
    expect(Object.values(await raw('reports'))).toMatchObject([{ yes: 1, no: 0 }]);
    for (const uid of ['ayse', 'fatma']) {
      const app = await on(uid);
      await app.vote(app.watched().reports[0], false);
      // A second answer from the same phone doesn't count.
      if (uid === 'ayse') await app.vote(app.watched().reports[0], false);
    }
    expect(Object.values(await raw('reports'))).toMatchObject([{ yes: 1, no: 2 }]);
    expect((await on('mehmet')).watched().reports).toEqual([]);
    expect(told.reportNotSent).not.toHaveBeenCalled();
  });

  it('can’t be changed, forged or deleted by others', async () => {
    await mark('ali');
    const [id] = Object.keys(await raw('reports'));
    const app = await on('veli');
    const now = { '.sv': 'timestamp' };
    const other = 'a'.repeat(32);
    const fresh = { kind: 'check', lat: 35, lon: 33, at: now, yes: 0, no: 0 };
    for (const values of [
      { [`reports/${id}`]: null },
      { [`reports/${id}/yes`]: 50 },
      { [`reports/${id}/lat`]: 35.1 },
      { [`reports/${id}/no`]: { '.sv': { increment: 1 } } },
      { [`votes/${id}/ali`]: 'no', [`reports/${id}/no`]: { '.sv': { increment: 1 } } },
      { [`votes/${id}/veli`]: 'no', [`reports/${id}/no`]: 2 },
      { [`reports/${other}`]: fresh },
      { [`reports/${other}`]: { ...fresh, yes: 9 }, 'reporters/veli': { last: other, at: now } },
      {
        [`reports/${other}`]: { ...fresh, note: 'hi' },
        'reporters/veli': { last: other, at: now },
      },
      { 'reporters/ali': null },
      { [`votes/${id}`]: null },
    ])
      await expect(app.changeReports(config, values), JSON.stringify(values)).rejects.toThrow(
        app.Denied,
      );
  });

  it('are deleted by whoever reads them after they ended', async () => {
    await mark('ali');
    const [id] = Object.keys(await raw('reports'));
    await raw(`votes/${id}/veli`, { method: 'PUT', body: '"yes"' });
    await raw(`reports/${id}/at`, { method: 'PUT', body: String(Date.now() - 3 * 3_600_000) });
    expect((await on('veli')).watched().reports).toEqual([]);
    expect([await raw('reports'), await raw('votes')]).toEqual([null, null]);
  });

  it('leave no trace of the phone after all data was deleted', async () => {
    await mark('ali');
    const app = await on('ali');
    await expect(app.forgetReports()).rejects.toThrow(); // within the minute: it is tried again
    await raw('reporters/ali/at', { method: 'PUT', body: String(Date.now() - 61_000) });
    await app.forgetReports();
    expect(await raw('reporters')).toBeNull();
    expect(app.reportsAnswer()).toBeUndefined();
  });

  it('are neither read nor sent until the driver wants them', async () => {
    await mark('ali');
    const app = await on('veli');
    app.answerReports(false);
    await app.refreshReports();
    app.propose({ latitude: 35.1, longitude: 33.3 });
    await app.settle();
    expect(app.watched().reports).toEqual([]);
    expect(Object.keys(await raw('reports'))).toHaveLength(1);
  });

  it('warn a driver on the way, and ask after it', async () => {
    await mark('ali');
    const app = await on('veli');
    for (let i = -12; i <= 5; i++)
      app.driven({
        id: '',
        time: Date.now() + i * 1000,
        latitude: HERE.latitude + i / 1000,
        longitude: HERE.longitude,
        speed: 15,
        accuracy: 5,
      });
    expect(told.warnAhead.mock.calls).toEqual([['900 m ileride çevirme', '1 sürücü gördü']]);
    expect(app.watched()).toMatchObject({ question: { kind: 'check' }, ahead: undefined });
  });
});
