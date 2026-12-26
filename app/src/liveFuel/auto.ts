/** Reads the car's fuel when the app opens, from what the driver has already set up. */
import { readBmwCar, saveCarData } from '../carLink/read';
import { LinkError } from '../carLink/http';
import { CAR_ACCOUNTS } from '../carLink/reading';
import { readLink } from '../carLink/stored';
import { fleet } from '../db/fleet';
import { levelReadings } from '../db/history';
import { percentText, t } from '../i18n';
import { readAdapter } from '../obd/session';
import { lastRead, rememberedAdapter, saveLastRead } from './store';

export const OBD_EVERY = 10 * 60_000;
/** BMW allows 50 requests a day, so this leaves some for the button. */
export const BMW_EVERY = 30 * 60_000;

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

async function fromBmw() {
  if (!CAR_ACCOUNTS) return;
  const link = await readLink();
  if (!link || link.carId !== fleet().active) return;
  if (recent(lastRead('bmw'), link.carId, BMW_EVERY)) return;
  const done = (ok: boolean, text: string) =>
    saveLastRead('bmw', { time: Date.now(), carId: link.carId, ok, text });
  // Noted before asking, so that a failing link doesn't use up the day's requests.
  done(false, t('Okunuyor…'));
  try {
    const data = await readBmwCar();
    if (fleet().active === link.carId) done(true, saveCarData(data, link.carId));
  } catch (error) {
    done(false, error instanceof LinkError ? error.message : t('Bağlantı kurulamadı.'));
  }
}

/** Never fails: a problem is kept for the card of its source to show. */
export async function autoRead(): Promise<void> {
  await Promise.all(
    [fromAdapter, fromBmw].map((read) =>
      read().catch((error) => console.warn('Automatic fuel reading', error)),
    ),
  );
}
