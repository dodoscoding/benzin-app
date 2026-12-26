import { fleet } from '../db/fleet';
import { levelReadings, readHistory } from '../db/history';
import { number } from '../screens/trips';
import * as bmw from './bmw';
import { LinkError, type CarFuel } from './http';
import { levelFrom } from './reading';
import { linkEra, readLink, saveLink } from './stored';

/** Saves the car's value for the active car and says what happened. */
export function saveCarFuel(value: CarFuel): string {
  const history = readHistory();
  if (!history) return 'Kaydedilemedi.';
  const reading = levelFrom(value, history.car.tankLitres, history.levelReadings, Date.now());
  const when = new Date(value.time).toLocaleString('tr-TR');
  if (!reading) return `Yeni veri yok. Aracın son bildirimi: ${when}.`;
  if (levelReadings.add(reading)) return 'Kaydedilemedi.';
  return `${number(value.litres, 1)} L kaydedildi. Aracın bildirim zamanı: ${when}.`;
}

async function ask(): Promise<CarFuel> {
  const era = linkEra();
  const stillLinked = () => {
    if (era !== linkEra()) throw new LinkError('BMW bağlantısı kaldırıldı.');
  };
  const link = await readLink();
  if (!link) throw new LinkError('BMW hesabı bağlı değil.');
  const tokens = await bmw.refresh(link.clientId, link.refresh);
  stillLinked();
  await saveLink({ ...link, refresh: tokens.refresh });
  const value = await bmw.fuel(tokens.access, link.vin, link.containerId);
  stillLinked();
  // The driver may have switched cars while BMW answered.
  if (fleet().active !== link.carId) throw new LinkError('Aktif araç değişti.');
  return value;
}

let asking: Promise<CarFuel> | undefined;

/**
 * The fuel of the linked BMW. A second call while one runs gets the same answer, because BMW's
 * refresh token works only once.
 */
export function readBmwFuel(): Promise<CarFuel> {
  asking ??= ask().finally(() => (asking = undefined));
  return asking;
}
