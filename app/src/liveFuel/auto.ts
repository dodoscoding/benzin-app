/** Reads the car's fuel when the app opens, from what the driver has already set up. */
import { takeCarData } from '../carLink/read';
import { readAccount, readAccountData } from '../carLink/accounts';
import { LinkError } from '../carLink/http';
import { CAR_ACCOUNTS } from '../carLink/reading';
import { fleet } from '../db/fleet';
import { levelReadings } from '../db/history';
import { percentText, t } from '../i18n';
import { readAdapter } from '../obd/session';
import { lastRead, rememberedAdapter, saveLastRead } from './store';

export const OBD_EVERY = 10 * 60_000;
/** BMW and MINI allow 50 requests a day, so this leaves some for the button. The others allow more. */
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
  await readRemembered();
}

/** Reads the adapter of the active car, if it has one. How it went is kept as the last reading. */
export async function readRemembered(): Promise<void> {
  const adapter = rememberedAdapter();
  if (!adapter || adapter.carId !== fleet().active) return;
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

async function fromAccount() {
  const carId = fleet().active;
  if (!CAR_ACCOUNTS || recent(lastRead('account'), carId, ACCOUNT_EVERY)) return;
  if (!(await readAccount(carId))) return;
  const done = (ok: boolean, text: string) =>
    saveLastRead('account', { time: Date.now(), carId, ok, text });
  // Noted before asking, so that a failing link doesn't use up the day's requests.
  done(false, t('Okunuyor…'));
  try {
    const data = await readAccountData(carId);
    if (fleet().active !== carId) return;
    const { note, failed } = takeCarData(data, carId);
    done(!failed, note);
  } catch (error) {
    done(false, error instanceof LinkError ? error.message : t('Bağlantı kurulamadı.'));
  }
}

/** Never fails: a problem is kept for the card of its source to show. */
export async function autoRead(): Promise<void> {
  await Promise.all(
    [fromAdapter, fromAccount].map((read) =>
      read().catch((error) => console.warn('Automatic fuel reading', error)),
    ),
  );
}
