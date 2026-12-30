/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Invitation } from './carFile';

/**
 * Phones with the app's real code and the real rules, on Firebase's own emulator:
 *   java -jar firebase-database-emulator-v4.11.2.jar --port 9000
 *   FIREBASE_DATABASE_EMULATOR_HOST=127.0.0.1:9000 npx vitest run src/sharedCar/sync.test.ts
 * Without it these are skipped, as in `npm run check`.
 */
const HOST = process.env.FIREBASE_DATABASE_EMULATOR_HOST;
const SPACE = 'fuellog-test';

type Phone = {
  uid: string;
  sqlite: DatabaseSync;
  kept: Map<string, string>;
  keychain: Map<string, string>;
};
let phone: Phone;
let offline = false;

vi.mock('expo-sqlite', () => ({
  openDatabaseSync: () => {
    const { sqlite } = phone;
    return {
      execSync: (sql: string) => sqlite.exec(sql),
      getAllSync: (sql: string, params: SQLInputValue[] = []) => sqlite.prepare(sql).all(...params),
      getFirstSync: (sql: string, params: SQLInputValue[] = []) =>
        sqlite.prepare(sql).get(...params) ?? null,
      runSync(sql: string, params: SQLInputValue[] = []) {
        const { changes, lastInsertRowid } = sqlite.prepare(sql).run(...params);
        return { changes, lastInsertRowId: lastInsertRowid };
      },
      withTransactionSync(task: () => void) {
        sqlite.exec('BEGIN');
        try {
          task();
          sqlite.exec('COMMIT');
        } catch (error) {
          sqlite.exec('ROLLBACK');
          throw error;
        }
      },
    };
  },
}));
vi.mock('expo-sqlite/kv-store', () => ({
  default: {
    getItemSync: (key: string) => phone.kept.get(key) ?? null,
    setItemSync: (key: string, value: string) => phone.kept.set(key, value),
  },
}));
vi.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 1,
  getItemAsync: async (key: string) => phone.keychain.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void phone.keychain.set(key, value),
  deleteItemAsync: async (key: string) => void phone.keychain.delete(key),
}));
vi.mock('react-native', () => ({
  AppState: { currentState: 'active', addEventListener: vi.fn() },
}));
vi.mock('./config', () => ({
  sharingConfig: () => ({ url: `http://${HOST}/?ns=${SPACE}`, key: 'key' }),
}));
vi.mock('expo-crypto', async () => {
  const crypto = await import('node:crypto');
  return {
    CryptoDigestAlgorithm: { SHA256: 'sha256' },
    digestStringAsync: async (kind: string, text: string) =>
      crypto.createHash(kind).update(text).digest('hex'),
    getRandomBytes: (length: number) => new Uint8Array(crypto.randomBytes(length)),
    AESEncryptionKey: { import: async (hex: string) => Buffer.from(hex, 'hex') },
    AESSealedData: { fromCombined: (text: string) => Buffer.from(text, 'base64') },
    aesEncryptAsync: async (bytes: Uint8Array, key: Buffer) => {
      const iv = crypto.randomBytes(12);
      const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
      const text = Buffer.concat([iv, cipher.update(bytes), cipher.final(), cipher.getAuthTag()]);
      return { combined: async () => text.toString('base64') };
    },
    aesDecryptAsync: async (sealed: Buffer, key: Buffer) => {
      const cipher = crypto.createDecipheriv('aes-256-gcm', key, sealed.subarray(0, 12));
      cipher.setAuthTag(sealed.subarray(-16));
      return new Uint8Array(Buffer.concat([cipher.update(sealed.subarray(12, -16)), cipher.final()]));
    },
  };
});

/** What the emulator takes for a signed-in phone. */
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
  if (offline) throw new TypeError('Network request failed');
  if (!/googleapis/.test(url)) return network(url, init);
  const { uid } = phone;
  return Response.json({ localId: uid, idToken: tokenOf(uid), refreshToken: uid, expiresIn: '3600' });
});

const newPhone = (uid: string): Phone => ({
  uid,
  sqlite: new DatabaseSync(':memory:'),
  kept: new Map(),
  keychain: new Map(),
});

async function on(which: Phone) {
  phone = which;
  vi.resetModules();
  const history = await import('../db/history');
  const fleet = await import('../db/fleet');
  const merge = await import('./merge');
  const sync = await import('./sync');
  const shares = await import('./shares');
  const cloud = await import('./cloud');
  return { ...history, ...fleet, ...merge, ...sync, ...shares, ...cloud };
}

/** The database as it is, past the rules. */
const raw = async (path: string, init?: RequestInit) =>
  (
    await network(`http://${HOST}/${path}.json?ns=${SPACE}`, {
      ...init,
      headers: { Authorization: 'Bearer owner' },
    })
  ).json();

const golf = { name: 'Golf', bodyType: 'hatchback', tankLitres: 50, averageConsumption: 6 } as const;
const config = { url: `http://${HOST}/?ns=${SPACE}`, key: 'key' };
const HOUR = 3_600_000;
let mine: Phone, theirs: Phone, strangers: Phone;

describe.skipIf(!HOST)('a shared car', () => {
  beforeEach(async () => {
    offline = false;
    mine = newPhone('me');
    theirs = newPhone('ayse');
    strangers = newPhone('stranger');
    await raw('cars', { method: 'DELETE' });
    const rules = readFileSync(new URL('../../../firebase/database.rules.json', import.meta.url));
    expect(await raw('.settings/rules', { method: 'PUT', body: rules })).toEqual({ status: 'ok' });
  });

  /** My car, and the invitation in the file that goes to someone. */
  async function invited(name = 'Ayşe') {
    const app = await on(mine);
    if (!app.readHistory()) {
      app.saveCar(golf);
      app.fillUps.add({ time: Date.now() - 10 * HOUR, litres: 40, full: true });
    }
    const invitation = await app.invite(1, name);
    await app.sync();
    return { file: app.carFile(1)!, invitation };
  }

  async function join(who: Phone, { file, invitation }: Awaited<ReturnType<typeof invited>>) {
    const app = await on(who);
    const { carId } = app.mergeCar(file, app.findCar(file).same?.id, Date.now())!;
    await app.accept(carId, invitation);
    return app;
  }
  const litres = (app: Awaited<ReturnType<typeof on>>) =>
    app.readHistory()!.fillUps.map((fillUp) => fillUp.litres);

  it('goes both ways by itself, and rests when nothing changes', async () => {
    let app = await join(theirs, await invited());
    expect(app.shareOf(1)).toMatchObject({ owner: false });
    app.fillUps.add({ time: Date.now() - HOUR, litres: 12, full: false });
    await app.sync();
    app = await on(mine);
    const joined = vi.fn();
    app.onShareChanged(joined);
    await app.sync();
    expect(joined).toHaveBeenCalledOnce();
    expect(litres(app)).toEqual([40, 12]);
    expect(await app.people(1)).toMatchObject([{ uid: 'ayse', name: 'Ayşe' }]);
    app.fillUps.remove(app.readHistory()!.fillUps[0].id);
    await app.sync();
    app = await on(theirs);
    await app.sync();
    expect(litres(app)).toEqual([12]);
    // Each has now sent what the other sent.
    for (const which of [mine, theirs, mine, theirs]) await (await on(which)).sync();
    const { stamps } = (await raw('cars'))[app.shareOf(1)!.id];
    for (const which of [mine, theirs]) await (await on(which)).sync();
    expect((await raw('cars'))[app.shareOf(1)!.id].stamps).toEqual(stamps);
  });

  it('leaves nothing readable in the database', async () => {
    await join(theirs, await invited());
    const all = JSON.stringify(await raw('cars'));
    expect(all).not.toMatch(/Golf|Ayşe|litres|tankLitres/);
    expect(all).toContain('phones');
  });

  it('takes an invitation once', async () => {
    const invitation = await invited();
    await join(theirs, invitation);
    const app = await join(strangers, invitation);
    expect(app.shareOf(1)?.ended).toBe(true);
  });

  it('refuses everyone who was not invited', async () => {
    const { invitation } = await invited();
    const app = await on(strangers);
    const { share } = invitation;
    for (const path of ['', '/stamps', '/phones', '/phones/me', '/members', '/invites', '/owner'])
      await expect(app.read(config, share + path)).rejects.toThrow(app.Denied);
    await expect(app.read(config, '')).rejects.toThrow(app.Denied);
    const code = 'a'.repeat(32);
    for (const values of [
      { 'members/stranger': code },
      { 'members/stranger': invitation.code }, // without using it up
      { owner: 'stranger' },
      { [`invites/${code}`]: Date.now() + HOUR },
      { 'members/stranger': code, [`invites/${code}`]: Date.now() + HOUR },
      { 'phones/stranger': 'x' },
      { 'phones/me': null },
      { [`invites/${invitation.code}`]: null },
    ])
      await expect(app.change(config, share, values)).rejects.toThrow(app.Denied);
    await expect(app.erase(config, share)).rejects.toThrow(app.Denied);
  });

  it('gives a driver no say over the others', async () => {
    const { share } = (await invited()).invitation;
    const app = await join(theirs, await invited('Ali'));
    for (const values of [
      { [`invites/${'b'.repeat(32)}`]: Date.now() + HOUR },
      { 'phones/me': 'x' },
      { 'members/me': null, owner: 'ayse' },
      { other: 1 },
    ])
      await expect(app.change(config, share, values)).rejects.toThrow(app.Denied);
    await expect(app.read(config, `${share}/members`)).rejects.toThrow(app.Denied);
    await expect(app.erase(config, share)).rejects.toThrow(app.Denied);
  });

  it('refuses an old and a cancelled invitation', async () => {
    const old = await invited();
    await raw(`cars/${old.invitation.share}/invites/${old.invitation.code}`, {
      method: 'PUT',
      body: String(Date.now() - 1000),
    });
    expect((await join(theirs, old)).shareOf(1)?.ended).toBe(true);
    const cancelled = await invited('Ali');
    const app = await on(mine);
    const waiting = await app.people(1);
    expect(waiting).toMatchObject([{ name: 'Ali' }]);
    await app.removePerson(1, waiting[0]);
    expect((await join(strangers, cancelled)).shareOf(1)?.ended).toBe(true);
  });

  it('shuts out a driver whom the owner removes, who keeps the records until then', async () => {
    let app = await join(theirs, await invited());
    app = await on(mine);
    await app.removePerson(1, (await app.people(1))[0]);
    app.fillUps.add({ time: Date.now() - HOUR, litres: 7, full: false });
    await app.sync();
    app = await on(theirs);
    await app.sync();
    expect(app.shareOf(1)?.ended).toBe(true);
    expect(litres(app)).toEqual([40]);
    // Until the owner invites again.
    app = await join(theirs, await invited());
    expect(app.shareOf(1)?.ended).toBeUndefined();
    expect(litres(app)).toEqual([40, 7]);
  });

  it('accepts later when there is no network, and once when the answer got lost', async () => {
    const invitation = await invited();
    offline = true;
    let app = await join(theirs, invitation);
    expect(app.shareOf(1)).toMatchObject({ invitation: invitation.invitation.code });
    offline = false;
    await app.sync();
    expect(app.shareOf(1)?.invitation).toBeUndefined();
    app.updateShare(1, invitation.invitation.share, { invitation: invitation.invitation.code });
    app = await on(theirs);
    await app.sync();
    expect(app.shareOf(1)?.ended).toBeUndefined();
  });

  it('leaves nothing behind when the owner ends it, also when that was offline', async () => {
    let app = await join(theirs, await invited());
    app = await on(mine);
    offline = true;
    await app.leave(1);
    await app.sync();
    expect(app.shareOf(1)).toBeUndefined();
    offline = false;
    await app.sync();
    expect(await raw('cars')).toBeNull();
    app = await on(theirs);
    await app.sync();
    expect(app.shareOf(1)?.ended).toBe(true);
    expect(litres(app)).toEqual([40]);
  });

  it('deletes everything with all data, and says so when it could not yet', async () => {
    const app = await join(theirs, await invited());
    offline = true;
    await expect(app.forgetSharing()).rejects.toThrow();
    expect(app.sharedCars()).toEqual([]);
    offline = false;
    await app.forgetSharing();
    const [share] = Object.values<Record<string, object>>(await raw('cars'));
    expect(JSON.stringify(share)).not.toContain('ayse');
    expect(theirs.keychain.size).toBe(0);
  });

  it('does not bring a removed car back', async () => {
    const app = await join(theirs, await invited());
    app.addCar({ ...golf, name: 'Kia' }, null);
    app.removeCar(1);
    const owner = await on(mine);
    owner.fillUps.add({ time: Date.now() - HOUR, litres: 7, full: false });
    await owner.sync();
    const again = await on(theirs);
    await again.sync();
    expect(again.cars().map((car) => car.name)).toEqual(['Kia']);
  });
});

it('reads an invitation only when it is whole', async () => {
  phone = newPhone('me');
  const { readCarFile } = await import('./carFile');
  const file = {
    sharedCar: 1,
    uid: 'a'.repeat(32),
    car: golf,
    soundSystems: [],
    trips: [],
    fillUps: [],
    odometerReadings: [],
    levelReadings: [],
    removed: [],
  };
  const invitation: Invitation = { share: 'b'.repeat(32), code: 'c'.repeat(32), key: 'd'.repeat(64) };
  const read = (value: object) => readCarFile(JSON.stringify({ ...file, invitation: value }), 0);
  expect(read(invitation)).toMatchObject({ invitation });
  expect(read({ ...invitation, share: '../x' })).not.toHaveProperty('invitation');
  expect(read({ ...invitation, key: '' })).not.toHaveProperty('invitation');
});
