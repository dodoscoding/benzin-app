/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Invitation } from './carFile';
import type { Question } from './doors';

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
type Button = { text: string; onPress?: (typed?: string) => void };
const { alerts, popups } = vi.hoisted(() => ({
  alerts: [] as unknown[][],
  popups: {
    askWithdrawn: vi.fn(),
    invitationRefused: vi.fn(),
    joinedCar: vi.fn(),
    notAllowed: vi.fn(),
    sharingFailed: vi.fn(),
  },
}));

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
vi.mock('../popup/results', () => popups);
vi.mock('react-native', () => ({
  Alert: { alert: (...shown: unknown[]) => alerts.push(shown), prompt: (...shown: unknown[]) => alerts.push(shown) },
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
  const doors = await import('./doors');
  return { ...history, ...fleet, ...doors, ...merge, ...sync, ...shares, ...cloud };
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
    alerts.length = 0;
    vi.clearAllMocks();
    mine = newPhone('me');
    theirs = newPhone('ayse');
    strangers = newPhone('stranger');
    await raw('cars', { method: 'DELETE' });
    await raw('doors', { method: 'DELETE' });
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

  describe('found by its Bluetooth', () => {
    const address = '00:12:6F:15:41:33';
    type App = Awaited<ReturnType<typeof on>>;
    /** Someone who entered the car alone. Returns the app and what it asks the driver. */
    async function drives(who: Phone, amount: number, name = 'Golf') {
      const app = await on(who);
      if (!app.readHistory()) {
        app.saveCar({ ...golf, name });
        app.pairRoute(1, { uid: address, name: 'VW BT' });
        app.fillUps.add({ time: Date.now() - amount * HOUR, litres: amount, full: false });
      }
      return check(app);
    }
    async function check(app: App) {
      const questions: Question[] = [];
      app.setQuestionListener((question) => questions.push(question));
      await app.sync();
      return { app, questions };
    }
    const only = <K extends Question['kind']>(questions: Question[], kind: K) => {
      expect(questions.map((question) => question.kind)).toEqual([kind]);
      return questions[0] as Extract<Question, { kind: K }>;
    };
    /** Both have the car, and the second one has asked. */
    async function asked() {
      expect((await drives(mine, 40)).questions).toEqual([]);
      const { app, questions } = await drives(theirs, 12, 'Araba');
      await app.ask(config, only(questions, 'found').tag, 'Ayşe');
      return app.askOf(1);
    }

    it('brings two cars together after a yes on each side', async () => {
      const waiting = await asked();
      let { app, questions } = await drives(mine, 40);
      const ask = only(questions, 'asked');
      expect(ask).toMatchObject({ uid: 'ayse', name: 'Ayşe' });
      expect(await app.askCode(ask.key)).toBe(waiting?.code);
      await app.allow(ask);
      expect((await check(app)).questions).toEqual([]);

      ({ app, questions } = await drives(theirs, 12));
      const allowed = only(questions, 'allowed');
      expect(allowed.car).toBe('Golf');
      expect(litres(app)).toEqual([12]);
      await app.join(allowed);
      expect(litres(app)).toEqual([40, 12]);
      expect(app.cars()).toEqual([{ id: 1, name: 'Araba' }]);
      ({ app } = await drives(mine, 40));
      expect(litres(app)).toEqual([40, 12]);
      expect(await app.people(1)).toMatchObject([{ uid: 'ayse', name: 'Ayşe' }]);

      // The permanent id settles on the first driver's, and nothing goes back and forth.
      const { uid } = app.carFile(1)!;
      for (const which of [theirs, mine, theirs]) await (await on(which)).sync();
      expect((await on(theirs)).carFile(1)!.uid).toBe(uid);
      const [share] = Object.values<{ stamps: object }>(await raw('cars'));
      for (const which of [mine, theirs]) await (await on(which)).sync();
      expect(Object.values<{ stamps: object }>(await raw('cars'))[0].stamps).toEqual(share.stamps);
      // The one who joined has left the door.
      const [door] = Object.values<Record<string, object>>(await raw('doors'));
      expect(Object.keys(door)).toEqual(['here']);
      expect(Object.keys(door.here)).toEqual(['me']);
    });

    it('sends nothing after a no, and asks neither side again', async () => {
      await asked();
      let { app, questions } = await drives(mine, 40);
      await app.refuse(only(questions, 'asked'));
      expect((await check(app)).questions).toEqual([]);
      ({ app, questions } = await drives(theirs, 12));
      await app.stopAsking(config, only(questions, 'refused').tag);
      expect((await check(app)).questions).toEqual([]);
      expect(await app.canAsk(1)).not.toBeNull();
      expect(await raw('cars')).toBeNull();
    });

    it('shows a stranger who knows the address neither the car nor an answer', async () => {
      await asked();
      let { app, questions } = await drives(mine, 40);
      await app.allow(only(questions, 'asked'));
      const all = JSON.stringify([await raw('doors'), await raw('cars')]);
      expect(all).not.toMatch(/Golf|Araba|litres|12:6F|126F/i);
      const share = app.shareOf(1)!.id;
      expect(all.match(new RegExp(share, 'g'))).toHaveLength(1); // only its own place

      app = await on(strangers);
      const [tag] = Object.keys(await raw('doors'));
      for (const path of ['', tag, `${tag}/answers`, `${tag}/answers/ayse`, `${tag}/asks`])
        await expect(app.readDoor(config, path)).rejects.toThrow(app.Denied);
      const now = { '.sv': 'timestamp' };
      const ask = { key: 'k'.repeat(44), name: 'Ayşe', at: now };
      for (const values of [
        { 'asks/stranger': ask }, // without being there
        { 'here/stranger': now, 'asks/ayse': ask },
        { 'here/stranger': 1 },
        { 'here/me': null },
        { 'answers/ayse/stranger': 'no' },
        { 'answers/ayse/me': 'no' },
        { 'answers/ayse': null },
        { other: 1 },
      ])
        await expect(app.changeDoor(config, tag, values)).rejects.toThrow(app.Denied);
      await expect(app.read(config, share)).rejects.toThrow(app.Denied);
    });

    it('ignores an answer that is no invitation for this phone', async () => {
      await asked();
      const [tag] = Object.keys(await raw('doors'));
      const app = await on(strangers);
      await app.changeDoor(config, tag, { 'here/stranger': { '.sv': 'timestamp' } });
      await app.changeDoor(config, tag, { 'answers/ayse/stranger': 'a.b.c' });
      expect((await drives(theirs, 12)).questions).toEqual([]);
    });

    it('leaves nothing at the door after unpairing, removing or deleting', async () => {
      await asked();
      let app = await on(theirs);
      await app.forgetSharing();
      app = await on(mine);
      app.unpair(address);
      await app.sync();
      expect(await raw('doors')).toBeNull();
      expect(theirs.keychain.size).toBe(0);
    });

    /** What the driver sees and taps. Returns the title once the tap has done its work. */
    async function tap(button: string, typed?: string) {
      const [title, , buttons] = alerts.pop() as [string, string, Button[]];
      expect(alerts).toEqual([]);
      const work = new Promise<void>((done) => finished.push(done));
      buttons.find(({ text }) => text === button)!.onPress!(typed);
      await work;
      return title;
    }
    const finished: (() => void)[] = [];
    /** The app as it starts, with its questions on the screen. */
    async function opens(who: Phone, amount: number, name?: string) {
      const { app } = await drives(who, amount, name);
      const questions = await import('./doorQuestions');
      questions.startDoorQuestions();
      app.onShareChanged(() => questions.isAsking() || finished.shift()?.());
      await app.sync();
      return app;
    }

    it('asks with one tap each, and says when a question was taken back', async () => {
      await opens(mine, 40);
      expect(alerts).toEqual([]);
      let app = await opens(theirs, 12, 'Araba');
      await tap('İzin iste', ' Ayşe ');
      const { tag } = (await app.askOf(1))!;

      // Ayşe asks anew while the first question is still on my screen.
      const owner = await opens(mine, 40);
      await vi.waitFor(() => expect(alerts).toHaveLength(1));
      app = await on(theirs);
      await app.stopAsking(config, tag);
      phone = mine;
      expect(await tap('İzin ver')).toBe('Ayşe de Golf kullanıyor. İzin ver?');
      expect(popups.askWithdrawn).toHaveBeenCalledOnce();
      expect(owner.shareOf(1)).toBeUndefined();
      app = await on(theirs);
      await app.ask(config, tag, 'Ayşe');

      await opens(mine, 40);
      await vi.waitFor(() => expect(alerts).toHaveLength(1));
      await tap('İzin ver');
      app = await opens(theirs, 12);
      await vi.waitFor(() => expect(alerts).toHaveLength(1));
      await tap('Birleştir');
      expect(popups.joinedCar).toHaveBeenCalledOnce();
      expect(popups.sharingFailed).not.toHaveBeenCalled();
      expect(litres(app)).toEqual([40, 12]);

      // Removed, perhaps by mistake: Ayşe can ask again.
      app = await on(mine);
      await app.removePerson(1, (await app.people(1))[0]);
      app = await opens(theirs, 12);
      expect(app.shareOf(1)?.ended).toBe(true);
      expect(alerts).toEqual([]);
      const { askForCar } = await import('./doorQuestions');
      askForCar((await app.canAsk(1))!, 1);
      await tap('İzin iste', 'Ayşe');
      expect(app.shareOf(1)).toBeUndefined();
      expect(await app.askOf(1)).not.toBeNull();
      await opens(mine, 40);
      await vi.waitFor(() => expect(alerts).toHaveLength(1));
    });

    it('does not offer a car again that the driver has left', async () => {
      await asked();
      let { app, questions } = await drives(mine, 40);
      await app.allow(only(questions, 'asked'));
      ({ app, questions } = await drives(theirs, 12));
      await app.join(only(questions, 'allowed'));
      await app.leave(1);
      expect((await check(app)).questions).toEqual([]);
    });
  });

  it('stays shared when the records are too many for the database', async () => {
    await invited();
    mine.sqlite.exec(`WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<45000)
      INSERT INTO fill_up(time, litres, full, carId) SELECT i, 1, 0, 1 FROM n`);
    const app = await on(mine);
    const warned = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await app.sync();
    expect(warned).toHaveBeenCalledOnce();
    expect(app.shareOf(1)?.ended).toBeUndefined();
    warned.mockRestore();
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

it('gives years of records more time than a small request', async () => {
  phone = newPhone('me');
  const { timeoutFor } = await import('./cloud');
  expect(timeoutFor(100)).toBeLessThan(31_000);
  expect(timeoutFor(5_000_000)).toBeGreaterThan(108_000 * 3);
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
