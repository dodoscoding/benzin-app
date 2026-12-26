import { fleet } from '../db/fleet';
import { levelReadings, readHistory } from '../db/history';
import { number } from '../screens/trips';
import { readTyres, saveTyres } from '../weather/tyreStore';
import * as bmw from './bmw';
import { LinkError, type CarData, type CarFuel, type CarTyres } from './http';
import { levelFrom } from './reading';
import { linkEra, readLink, saveLink } from './stored';

/** Saves the car's value for the active car and says what happened. */
function saveCarFuel(value: CarFuel): string {
  const history = readHistory();
  if (!history) return 'Kaydedilemedi.';
  const reading = levelFrom(value, history.car.tankLitres, history.levelReadings, Date.now());
  const when = new Date(value.time).toLocaleString('tr-TR');
  if (!reading) return `Yeni veri yok. Aracın son bildirimi: ${when}.`;
  if (levelReadings.add(reading)) return 'Kaydedilemedi.';
  return `${number(reading.level * history.car.tankLitres, 1)} L kaydedildi. Aracın bildirim zamanı: ${when}.`;
}

/** Takes over the car's tyre pressures unless a newer measurement is there. */
function saveCarTyres({ time, pressures, target }: CarTyres, carId: number): string {
  const { label, measured } = readTyres(carId);
  const unit = measured?.unit ?? label?.unit ?? 'bar';
  const newer = !measured || time > measured.time;
  saveTyres(carId, {
    // What the driver copied from the car's label stays.
    label: target && (!label || label.fromCar) ? { ...target, unit, fromCar: true } : label,
    measured: newer ? { ...pressures, unit, time, temperature: null, fromCar: true } : measured,
  });
  return newer ? 'Lastik basınçları alındı.' : 'Lastik basınçlarında yeni veri yok.';
}

export function saveCarData({ fuel, tyres }: CarData, carId: number): string {
  return [fuel && saveCarFuel(fuel), tyres && saveCarTyres(tyres, carId)].filter(Boolean).join(' ');
}

async function ask(): Promise<CarData> {
  const era = linkEra();
  const stillLinked = () => {
    if (era !== linkEra()) throw new LinkError('BMW bağlantısı kaldırıldı.');
  };
  const link = await readLink();
  if (!link) throw new LinkError('BMW hesabı bağlı değil.');
  const tokens = await bmw.refresh(link.clientId, link.refresh);
  stillLinked();
  await saveLink({ ...link, refresh: tokens.refresh });
  let { containerId } = link;
  if (link.keys !== 2) {
    containerId = await bmw.createContainer(tokens.access);
    stillLinked();
    await saveLink({ ...link, refresh: tokens.refresh, containerId, keys: 2 });
  }
  const data = await bmw.carData(tokens.access, link.vin, containerId);
  stillLinked();
  // The driver may have switched cars while BMW answered.
  if (fleet().active !== link.carId) throw new LinkError('Aktif araç değişti.');
  return data;
}

let asking: Promise<CarData> | undefined;

/**
 * The fuel and tyres of the linked BMW. A second call while one runs gets the same answer, because BMW's
 * refresh token works only once.
 */
export function readBmwCar(): Promise<CarData> {
  asking ??= ask().finally(() => (asking = undefined));
  return asking;
}
