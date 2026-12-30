/**
 * How two phones that know the same car by its Bluetooth find each other without a file. The address
 * isn't secret, so it opens nothing: it only leads to a door where someone can ask. A driver who was
 * there before says yes, and only then sends the invitation, locked for the phone that asked.
 */
import { CryptoDigestAlgorithm, digestStringAsync, getRandomBytes } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import storage from 'expo-sqlite/kv-store';
import { fromByteArray, toByteArray } from 'base64-js';
import nacl from 'tweetnacl';
import { bindings, cars } from '../db/fleet';
import { isBluetoothAddress } from '../tracking/soundSystem';
import type { Invitation } from './carFile';
import { changeDoor, Denied, readDoor, signIn } from './cloud';
import type { SharingConfig } from './config';
import { shareOf } from './shares';

type Door = {
  /** The database knows that this phone is here. */
  here?: boolean;
  /** Nobody was here before, so this phone never has to ask. */
  first?: boolean;
  /** The driver doesn't want to ask, or was refused. */
  quiet?: boolean;
  /** This phone has asked, under this name. */
  asked?: string;
  /** The asks this driver has answered. */
  answered?: string[];
};

export type Ask = { carId: number; tag: string; uid: string; key: string; name: string; at: number };
export type Answer = { carId: number; tag: string; uid: string; car: string; invitation: Invitation };
/** What only the driver can decide. */
export type Question =
  | { kind: 'found'; carId: number; tag: string }
  | ({ kind: 'asked' } & Ask)
  | ({ kind: 'allowed' } & Answer)
  | { kind: 'refused'; carId: number; tag: string };

/** The person has taken the question back, or asked anew with another key, since it was shown. */
export class Withdrawn extends Error {}

const DOORS = 'sharedCar.doors';
const secretPlace = (tag: string) => 'sharedCar.ask.' + tag;
export const MOST_NAME = 40;
const REFUSED = 'no';
const HEX = (digits: number) => new RegExp(`^[0-9a-f]{${digits}}$`);

const readDoors = (): Record<string, Door> => JSON.parse(storage.getItemSync(DOORS) ?? '{}');
const writeDoors = (doors: Record<string, Door>) =>
  storage.setItemSync(DOORS, JSON.stringify(doors));
function update(tag: string, values: Partial<Door>) {
  const doors = readDoors();
  writeDoors({ ...doors, [tag]: { ...doors[tag], ...values } });
}

const hash = (text: string) => digestStringAsync(CryptoDigestAlgorithm.SHA256, text);
/** What stands for the car in the database, so that its address isn't there. */
const tagOf = (address: string) => hash('fuellog-car:' + address);

/** The sound systems of the cars here that another phone could know too. */
const systems = () => {
  const here = new Set(cars().map((car) => car.id));
  return bindings().filter(({ uid, carId }) => here.has(carId) && isBluetoothAddress(uid));
};
/** Only the owner can let someone in, so a phone that joined a car leaves its door. */
const waitsAt = (carId: number) => {
  const share = shareOf(carId);
  return !share || (share.owner && !share.ended);
};
export const doorsToCheck = () =>
  Object.keys(readDoors()).length > 0 || systems().some(({ carId }) => waitsAt(carId));

/** The same six characters on every phone that knows the car, for comparing two phones by eye. */
export async function carCode(carId: number): Promise<string | null> {
  const system = systems().find((each) => each.carId === carId);
  if (!system) return null;
  const code = (await tagOf(system.uid)).slice(0, 6).toUpperCase();
  return code.slice(0, 3) + '-' + code.slice(3);
}

/** Four digits that both see, so that a stranger can't pass for someone by the name alone. */
export const askCode = async (key: string) =>
  String(parseInt((await hash(key)).slice(0, 8), 16) % 10_000).padStart(4, '0');

/** What this phone has asked, for the car's page. */
export async function askOf(carId: number): Promise<{ tag: string; code: string } | null> {
  for (const { uid } of systems().filter((each) => each.carId === carId)) {
    const tag = await tagOf(uid);
    const secret = readDoors()[tag]?.asked && (await SecureStore.getItemAsync(secretPlace(tag)));
    if (secret) return { tag, code: await askCode(publicKey(secret)) };
  }
  return null;
}

/**
 * Where the driver can ask by themselves: someone was here before whom they chose not to ask, or the
 * sharing ended, perhaps by mistake.
 */
export async function canAsk(carId: number): Promise<string | null> {
  const share = shareOf(carId);
  if (share && !share.ended) return null;
  for (const { uid } of systems().filter((each) => each.carId === carId)) {
    const tag = await tagOf(uid);
    if (share) return tag;
    const door = readDoors()[tag];
    if (door?.quiet && !door.first && !door.asked) return tag;
  }
  return null;
}

const publicKey = (secret: string) =>
  fromByteArray(nacl.box.keyPair.fromSecretKey(toByteArray(secret)).publicKey);

/** Doesn't ask again by itself. */
export function stayQuietAt(tag: string) {
  update(tag, { quiet: true });
}
export async function stayQuiet(carId: number) {
  for (const { uid } of systems().filter((each) => each.carId === carId))
    stayQuietAt(await tagOf(uid));
}

/** Lets the others know that a phone is here, once. Returns its account. */
async function enter(cloud: SharingConfig, tag: string): Promise<string> {
  const { uid } = await signIn(cloud);
  if (readDoors()[tag]?.here) return uid;
  const before = await readDoor<Record<string, number>>(cloud, `${tag}/here`);
  // Perhaps only the answer got lost the last time.
  if (!before?.[uid]) await changeDoor(cloud, tag, { [`here/${uid}`]: { '.sv': 'timestamp' } });
  update(tag, { here: true });
  return uid;
}

/** Asks whoever was here before. They see the name and the four digits. */
export async function ask(cloud: SharingConfig, tag: string, name: string) {
  const uid = await enter(cloud, tag);
  const secret = fromByteArray(getRandomBytes(nacl.box.secretKeyLength));
  await SecureStore.setItemAsync(secretPlace(tag), secret, {
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
  });
  await changeDoor(cloud, tag, {
    [`asks/${uid}`]: { key: publicKey(secret), name, at: { '.sv': 'timestamp' } },
    [`answers/${uid}`]: null,
  });
  update(tag, { asked: name, quiet: undefined });
}

/** Takes the question back, or tidies up after its answer. */
export async function stopAsking(cloud: SharingConfig, tag: string) {
  const { uid } = await signIn(cloud);
  await changeDoor(cloud, tag, { [`asks/${uid}`]: null, [`answers/${uid}`]: null });
  await SecureStore.deleteItemAsync(secretPlace(tag));
  update(tag, { asked: undefined, quiet: true });
}

const askId = ({ uid, at }: Ask) => uid + ':' + at;

/** Throws `Withdrawn` unless the question still stands as the driver saw it. */
export async function stillAsked(cloud: SharingConfig, { tag, uid, key }: Ask) {
  const asks = await readDoor<Record<string, Ask>>(cloud, `${tag}/asks`);
  if (asks?.[uid]?.key !== key) throw new Withdrawn();
}

/** Without an invitation the answer is no. `car` is its permanent id and its name here. */
export async function answer(
  cloud: SharingConfig,
  question: Ask,
  yes?: { invitation: Invitation; uid: string; car: string },
) {
  const { uid } = await signIn(cloud);
  let text = REFUSED;
  if (yes) {
    const mine = nacl.box.keyPair.fromSecretKey(getRandomBytes(nacl.box.secretKeyLength));
    const nonce = getRandomBytes(nacl.box.nonceLength);
    const bytes = new TextEncoder().encode(JSON.stringify(yes));
    const box = nacl.box(bytes, nonce, toByteArray(question.key), mine.secretKey);
    text = [mine.publicKey, nonce, box].map(fromByteArray).join('.');
  }
  await changeDoor(cloud, question.tag, { [`answers/${question.uid}/${uid}`]: text }).catch((e) => {
    throw e instanceof Denied ? new Withdrawn() : e; // only a question can be answered
  });
  const answered = readDoors()[question.tag]?.answered ?? [];
  update(question.tag, { answered: [...answered, askId(question)] });
}

/** Null for anything that isn't an invitation locked for this phone. */
function open(text: string, secret: string): Omit<Answer, 'carId' | 'tag'> | null {
  try {
    const [key, nonce, box] = text.split('.').map(toByteArray);
    const bytes = nacl.box.open(box, nonce, key, toByteArray(secret));
    if (!bytes) return null;
    const { invitation, uid, car } = JSON.parse(new TextDecoder().decode(bytes));
    const { share, code, key: carKey } = invitation;
    const right =
      HEX(32).test(uid) && HEX(32).test(share) && HEX(32).test(code) && HEX(64).test(carKey);
    if (!right || typeof car !== 'string') return null;
    return { uid, car: car.slice(0, 200), invitation: { share, code, key: carKey } };
  } catch {
    return null;
  }
}

let onQuestion: ((question: Question) => void) | undefined;
/** Hears each question with every check until it is answered. */
export function setQuestionListener(listener: typeof onQuestion) {
  onQuestion = listener;
}

/** Removes every trace of this phone at a door. */
async function leaveDoor(cloud: SharingConfig, tag: string) {
  const { uid } = await signIn(cloud);
  await changeDoor(cloud, tag, {
    [`here/${uid}`]: null,
    [`asks/${uid}`]: null,
    [`answers/${uid}`]: null,
  });
  await SecureStore.deleteItemAsync(secretPlace(tag));
  const { [tag]: _, ...others } = readDoors();
  writeDoors(others);
}

export async function closeDoors(cloud: SharingConfig) {
  for (const tag of Object.keys(readDoors())) await leaveDoor(cloud, tag);
}

/** Firebase lost the account, so nothing it knew of this phone counts. Only the driver's no stays. */
export function forgetAnswers() {
  writeDoors(
    Object.fromEntries(
      Object.entries(readDoors()).map(([tag, { quiet }]) => [tag, quiet ? { quiet } : {}]),
    ),
  );
}

export async function checkDoors(cloud: SharingConfig) {
  const waiting = new Map<string, number>();
  for (const { uid, carId } of systems())
    if (waitsAt(carId)) waiting.set(await tagOf(uid), carId);
  for (const tag of Object.keys(readDoors())) if (!waiting.has(tag)) await leaveDoor(cloud, tag);
  for (const [tag, carId] of waiting) await checkDoor(cloud, tag, carId);
}

async function checkDoor(cloud: SharingConfig, tag: string, carId: number) {
  const me = await enter(cloud, tag);
  const door = readDoors()[tag];

  if (door.asked) {
    const secret = await SecureStore.getItemAsync(secretPlace(tag));
    const answers = Object.values(
      (await readDoor<Record<string, string>>(cloud, `${tag}/answers/${me}`)) ?? {},
    );
    const allowed = secret && answers.map((text) => open(text, secret)).find(Boolean);
    if (allowed) onQuestion?.({ kind: 'allowed', carId, tag, ...allowed });
    else if (answers.includes(REFUSED)) onQuestion?.({ kind: 'refused', carId, tag });
    return;
  }

  if (!door.first && !door.quiet && !shareOf(carId)) {
    const here = (await readDoor<Record<string, number>>(cloud, `${tag}/here`)) ?? {};
    // The later one asks, so that two phones never ask each other.
    if (Object.entries(here).some(([uid, since]) => uid !== me && since < here[me]))
      return onQuestion?.({ kind: 'found', carId, tag });
    // Nobody can come before this phone any more.
    if (here[me]) update(tag, { first: true });
  }

  const asks = (await readDoor<Record<string, Ask>>(cloud, `${tag}/asks`)) ?? {};
  for (const [uid, { key, name, at }] of Object.entries(asks)) {
    const question = { carId, tag, uid, key, name, at };
    if (uid === me || door.answered?.includes(askId(question))) continue;
    onQuestion?.({ kind: 'asked', ...question });
  }
}
