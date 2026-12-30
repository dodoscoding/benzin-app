/** Keeps a shared car the same on every phone that drives it. */
import { AppState } from 'react-native';
import { CryptoDigestAlgorithm, digestStringAsync } from 'expo-crypto';
import { subscribe } from '../db/changes';
import { readCarFile, type Invitation } from './carFile';
import { AccountLost, change, Denied, erase, forgetAccount, read, signIn } from './cloud';
import { sharingConfig, type SharingConfig } from './config';
import {
  answer,
  checkDoors,
  closeDoors,
  doorsToCheck,
  forgetAnswers,
  stayQuiet,
  stillAsked,
  type Answer,
  type Ask,
} from './doors';
import { carFile, mergeCar, nameCar } from './merge';
import { newKey, randomId, seal, unseal } from './seal';
import {
  addShare,
  dropShare,
  keyOf,
  leftShares,
  setLeft,
  sharedCars,
  shareOf,
  updateShare,
  type Share,
} from './shares';

/** After a change, so that several at once go together. */
const PAUSE_MS = 5_000;
/** How often the others are asked while the app is on screen, and the least time between two syncs. */
const EVERY_MS = 60_000;
/** Clocks differ a little. Without this an entry from a phone that is ahead would be refused. */
const CLOCK_MS = 10 * 60_000;
/** What the database's rules take from one phone, decades of driving. */
const MOST_SEALED = 5_000_000;
const INVITATION_MS = 7 * 24 * 60 * 60_000;

const listeners = new Set<() => void>();
export function onShareChanged(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export const tell = () => listeners.forEach((listener) => listener());

function config(): SharingConfig {
  const found = sharingConfig();
  if (!found) throw Error('No Firebase project in this build');
  return found;
}

/** The owner makes a place for the car the first time, and an invitation for one person each time. */
export async function invite(carId: number, name: string): Promise<Invitation> {
  const cloud = config();
  const { uid } = await signIn(cloud);
  const code = randomId();
  const until = Date.now() + INVITATION_MS;
  let share = shareOf(carId);
  let key = share && !share.ended ? await keyOf(carId) : null;
  if (share && key) {
    if (!share.owner) throw Error('Only the owner invites');
    await change(cloud, share.id, { [`invites/${code}`]: until });
  } else {
    share = { id: randomId(), owner: true, seen: {}, names: {} };
    key = newKey();
    await change(cloud, share.id, { owner: uid, [`invites/${code}`]: until });
    await addShare(carId, share, key);
  }
  updateShare(carId, share.id, { names: { ...shareOf(carId)?.names, [code]: name } });
  tell();
  void sync();
  return { share: share.id, code, key };
}

/** Accepts the invitation that came with a car. Without a network it is accepted later. */
export async function accept(carId: number, { share, code, key }: Invitation) {
  const known = shareOf(carId);
  if (!sharingConfig() || (known && !known.ended)) return;
  await addShare(carId, { id: share, owner: false, invitation: code, seen: {}, names: {} }, key);
  tell();
  await sync();
}

/** Lets in the person who asked at the car's door. The records go first, so that they find them. */
export async function allow(question: Ask) {
  const { carId } = question;
  await stillAsked(config(), question);
  const shared = shareOf(carId);
  const invitation = await invite(carId, question.name);
  await sync();
  const file = carFile(carId);
  try {
    if (!file) throw Error('The car is gone');
    await answer(config(), question, { invitation, uid: file.uid, car: file.car.name });
  } catch (error) {
    if (shared) await removePerson(carId, { code: invitation.code }).catch(() => {}); // it ends by itself too
    else await leave(carId); // nobody else is in it
    throw error;
  }
}

export async function refuse(question: Ask) {
  await stillAsked(config(), question);
  await answer(config(), question);
}

/** Goes on with the car of the person who said yes. The next sync also leaves the door. */
export async function join({ carId, uid, invitation }: Answer) {
  nameCar(carId, uid);
  await accept(carId, invitation);
}

export type Person = { name?: string; uid?: string; code: string };

/** For the owner: who drives the car, and who has yet to accept. */
export async function people(carId: number): Promise<Person[]> {
  const share = shareOf(carId);
  if (!share?.owner || share.ended) return [];
  const cloud = config();
  const [members, invites] = await Promise.all([
    read<Record<string, string>>(cloud, `${share.id}/members`),
    read<Record<string, number>>(cloud, `${share.id}/invites`),
  ]);
  return [
    ...Object.entries(members ?? {}).map(([uid, code]) => ({ uid, code, name: share.names[code] })),
    ...Object.entries(invites ?? {})
      .filter(([, until]) => until > Date.now())
      .map(([code]) => ({ code, name: share.names[code] })),
  ];
}

/** From here on the database refuses the person, or the invitation. What they already have stays. */
export async function removePerson(carId: number, { uid, code }: Person) {
  const share = shareOf(carId);
  if (!share?.owner) return;
  await change(
    config(),
    share.id,
    uid
      ? { [`members/${uid}`]: null, [`stamps/${uid}`]: null, [`phones/${uid}`]: null }
      : { [`invites/${code}`]: null },
  );
  tell();
}

/** The owner ends it for everyone, anyone else only leaves. */
export async function leave(carId: number) {
  await dropShare(carId);
  await stayQuiet(carId); // the others are still there, which would ask at once to join them again
  tell();
  void sync();
}

/** For deleting all data. Throws while something is left in the database, so that it is tried again. */
export async function forgetSharing() {
  for (const carId of sharedCars()) await dropShare(carId);
  if (!sharingConfig()) return;
  if (leftShares().length) await tellLeft(config());
  await closeDoors(config());
  await forgetAccount();
}

async function tellLeft(cloud: SharingConfig) {
  const { uid } = await signIn(cloud);
  for (const left of leftShares()) {
    try {
      if (left.owner) await erase(cloud, left.id);
      else
        await change(cloud, left.id, {
          [`members/${uid}`]: null,
          [`stamps/${uid}`]: null,
          [`phones/${uid}`]: null,
        });
    } catch (error) {
      if (!(error instanceof Denied)) throw error; // denied: it is gone already
    }
    setLeft(leftShares().filter((other) => other.id !== left.id));
  }
}

async function acceptInvitation(cloud: SharingConfig, share: Share, uid: string) {
  const code = share.invitation!;
  try {
    await change(cloud, share.id, { [`members/${uid}`]: code, [`invites/${code}`]: null });
  } catch (error) {
    // Perhaps it was accepted before, and only the answer got lost.
    if (!(error instanceof Denied) || (await read(cloud, `${share.id}/members/${uid}`)) !== code)
      throw error;
  }
}

async function syncCar(cloud: SharingConfig, carId: number) {
  const share = shareOf(carId);
  // A removed car waits: reading for it would bring it back.
  if (!share || share.ended || !carFile(carId)) return;
  const { uid } = await signIn(cloud);
  const key = await keyOf(carId);
  try {
    // The Keychain doesn't move to a new phone with a backup.
    if (!key) throw new Denied('No key');
    if (share.invitation) {
      await acceptInvitation(cloud, share, uid);
      if (!updateShare(carId, share.id, { invitation: undefined })) return;
      tell();
    }
    const stamps = (await read<Record<string, number>>(cloud, `${share.id}/stamps`)) ?? {};
    for (const [phone, stamp] of Object.entries(stamps)) {
      if (phone === uid || share.seen[phone] === stamp) continue;
      const sealed = await read<string>(cloud, `${share.id}/phones/${phone}`, MOST_SEALED);
      if (!sealed) continue;
      const now = Date.now() + CLOCK_MS;
      // One phone that sent something unreadable must not stop the others.
      const file = await unseal(sealed, key)
        .then((text) => readCarFile(text, now))
        .catch((error) => (console.warn('Shared car not opened', error), null));
      if (shareOf(carId)?.id !== share.id || !carFile(carId)) return;
      if (!file || file === 'newer') continue;
      mergeCar(file, carId, now);
      updateShare(carId, share.id, { seen: { ...shareOf(carId)?.seen, [phone]: stamp } });
      // Someone who has just joined still shows as invited on the owner's open page.
      if (!(phone in share.seen)) tell();
    }
    const file = carFile(carId);
    if (!file) return;
    const text = JSON.stringify(file);
    const digest = await digestStringAsync(CryptoDigestAlgorithm.SHA256, text);
    if (digest === shareOf(carId)?.sent) return;
    const sealed = await seal(text, key);
    // The refusal would look as if the owner had removed this phone.
    if (sealed.length > MOST_SEALED) throw Error('Too many records to share');
    await change(cloud, share.id, {
      [`phones/${uid}`]: sealed,
      [`stamps/${uid}`]: { '.sv': 'timestamp' },
    });
    updateShare(carId, share.id, { sent: digest });
  } catch (error) {
    if (!(error instanceof Denied)) throw error;
    updateShare(carId, share.id, { ended: true, invitation: undefined });
    tell();
  }
}

async function syncAll() {
  const cloud = sharingConfig();
  if (!cloud || !(sharedCars().length || leftShares().length || doorsToCheck())) return;
  try {
    if (leftShares().length) await tellLeft(cloud);
    for (const carId of sharedCars()) await syncCar(cloud, carId);
    // Its questions need someone who looks at the screen.
    if (AppState.currentState === 'active') await checkDoors(cloud);
  } catch (error) {
    if (!(error instanceof AccountLost)) throw error;
    accountLost();
  }
}

/** Whoever hears it first from Firebase, also the reports on the map, says so here. */
export function accountLost() {
  for (const carId of sharedCars()) updateShare(carId, shareOf(carId)!.id, { ended: true });
  setLeft([]);
  forgetAnswers();
  tell();
}

let running: Promise<void> | undefined;
let again = false;
let last = -Infinity;

/** Brings every shared car up to date. A failure, such as no network, is made good by the next one. */
export function sync(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    do {
      again = false;
      last = Date.now();
      await syncAll().catch((error) => console.warn('Shared cars not synced', error));
    } while (again);
  })().finally(() => {
    running = undefined;
  });
  return running;
}

/** Also in the background, so that a drive reaches the others when it ends. Call once. */
export function startSync() {
  let timer: ReturnType<typeof setTimeout> | undefined;
  subscribe(() => {
    if (timer || !(sharedCars().length || doorsToCheck())) return;
    // While driving, the history changes every minute.
    const wait = Math.max(PAUSE_MS, Math.min(EVERY_MS, last + EVERY_MS - Date.now()));
    timer = setTimeout(() => {
      timer = undefined;
      void sync();
    }, wait);
  });
  AppState.addEventListener('change', (state) => state === 'active' && void sync());
  setInterval(() => AppState.currentState === 'active' && void sync(), EVERY_MS);
  void sync();
}
