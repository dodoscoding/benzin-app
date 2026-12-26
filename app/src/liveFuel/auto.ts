import { percentText, t } from '../i18n';
/** Reads the car's fuel when the app opens, from what the driver has already set up. */
import { readBmwCar, saveCarData } from '../carLink/read';
import { readAccount, readAccountData } from '../carLink/accounts';
import { LinkError, type CarData } from '../carLink/http';
import { CAR_ACCOUNTS } from '../carLink/reading';
import { readLink } from '../carLink/stored';
import { fleet } from '../db/fleet';
import { levelReadings } from '../db/history';
import { readAdapter } from '../obd/session';
import { lastRead, rememberedAdapter, saveLastRead } from './store';

export const OBD_EVERY = 10 * 60_000;
/** BMW allows 50 requests a day, so this leaves some for the button. The others allow more. */
export const ACCOUNT_EVERY = 30 * 60_000;

/** Whether a reading of this car was made or tried less than `every` ago. */
const recent = (last: ReturnType<typeof lastRead>, carId: number, every: number) =>
  !!last && last.carId === carId && Date.now() - last.time < every;

async function fromAdapter() {
  const adapter = rememberedAdapter();
  if (!adapter || adapter.carId !== fleet().active) return;
  const last = lastRead('obd');
  // A failed try costs nothing, and the driver may have reached the car since.
  if (last?.ok && recent(last, adapter.carId, OBD_EVERY)) return;
  const done = (ok: boolean, text: string) =>
    saveLastRead('obd', { time: Date.now(), carId: adapter.carId, ok, text });
  try {
    const level = await readAdapter(adapter.id);
    // Switched off, or the car changed, while the adapter answered.
    if (rememberedAdapter()?.id !== adapter.id || fleet().active !== adapter.carId) return;
    if (levelReadings.add({ time: Date.now(), level })) done(false, t('Kaydedilemedi.'));
    else done(true, t('{percent} kaydedildi.', { percent: percentText(Math.round(level * 100)) }));
  } catch {
    if (rememberedAdapter()?.id === adapter.id) done(false, t('Adaptöre veya araca ulaşılamadı.'));
  }
}

async function fromMaker(source: 'bmw' | 'account', carId: number, read: () => Promise<CarData>) {
  if (recent(lastRead(source), carId, ACCOUNT_EVERY)) return;
  const done = (ok: boolean, text: string) =>
    saveLastRead(source, { time: Date.now(), carId, ok, text });
  // Noted before asking, so that a failing link doesn't use up the day's requests.
  done(false, t('Okunuyor…'));
  try {
    const data = await read();
    if (fleet().active === carId) done(true, saveCarData(data, carId));
  } catch (error) {
    done(false, error instanceof LinkError ? error.message : t('Bağlantı kurulamadı.'));
  }
}

async function fromBmw() {
  if (!CAR_ACCOUNTS) return;
  const link = await readLink();
  if (link?.carId === fleet().active) await fromMaker('bmw', link.carId, readBmwCar);
}

async function fromAccount() {
  if (!CAR_ACCOUNTS) return;
  const carId = fleet().active;
  if (await readAccount(carId)) await fromMaker('account', carId, () => readAccountData(carId));
}

/** Never fails: a problem is kept for the card of its source to show. */
export async function autoRead(): Promise<void> {
  await Promise.all(
    [fromAdapter, fromBmw, fromAccount].map((read) =>
      read().catch((error) => console.warn('Automatic fuel reading', error)),
    ),
  );
}
