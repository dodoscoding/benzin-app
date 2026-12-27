import { fleet } from '../db/fleet';
import { levelReadings, readHistory } from '../db/history';
import { locale, t } from '../i18n';
import { number } from '../screens/trips';
import { readTyres, saveTyres } from '../weather/tyreStore';
import type { CarData, CarFuel, CarTyres } from './http';
import { levelFrom } from './reading';

/** What became of the car's data: what to say, and whether something was saved or couldn't be. */
export type CarReading = {
  note: string;
  saved?: 'fuel' | 'tyres';
  failed?: boolean;
  /** Nothing was saved, as another car is active by now. */
  otherCar?: boolean;
};

/** Saves the car's value for the active car and says what happened. */
function saveCarFuel(value: CarFuel): CarReading {
  const history = readHistory();
  if (!history) return { note: t('Kaydedilemedi.'), failed: true };
  const reading = levelFrom(value, history.car.tankLitres, history.levelReadings, Date.now());
  const when = new Date(value.time).toLocaleString(locale());
  if (!reading) return { note: t('Yeni veri yok. Aracın son bildirimi: {when}.', { when }) };
  if (levelReadings.add(reading)) return { note: t('Kaydedilemedi.'), failed: true };
  const note = t('{litres} L kaydedildi. Aracın bildirim zamanı: {when}.', {
    litres: number(reading.level * history.car.tankLitres, 1),
    when,
  });
  return { note, saved: 'fuel' };
}

/** Takes over the car's tyre pressures unless a newer measurement is there. */
function saveCarTyres({ time, pressures, target }: CarTyres, carId: number): CarReading {
  const { label, measured } = readTyres(carId);
  const unit = measured?.unit ?? label?.unit ?? 'bar';
  const newer = !measured || time > measured.time;
  saveTyres(carId, {
    // What the driver copied from the car's label stays.
    label: target && (!label || label.fromCar) ? { ...target, unit, fromCar: true } : label,
    measured: newer ? { ...pressures, unit, time, temperature: null, fromCar: true } : measured,
  });
  return newer
    ? { note: t('Lastik basınçları alındı.'), saved: 'tyres' }
    : { note: t('Lastik basınçlarında yeni veri yok.') };
}

/** A storage problem is one of saving, not of the connection that brought the data. */
function kept(save: () => CarReading): CarReading {
  try {
    return save();
  } catch (error) {
    console.error('Car data not saved', error);
    return { note: t('Kaydedilemedi.'), failed: true };
  }
}

/** Saves what the car `carId` sent, unless another car became active while it was read. */
export function takeCarData({ fuel, tyres }: CarData, carId: number): CarReading {
  if (fleet().active !== carId)
    return { note: t('Aktif araç değişti. Tekrar oku.'), otherCar: true };
  const parts = [
    fuel && kept(() => saveCarFuel(fuel)),
    tyres && kept(() => saveCarTyres(tyres, carId)),
  ].filter((part) => !!part);
  return {
    note: parts.map((part) => part.note).join(' '),
    // The fuel comes first, so it names the popup when both are saved.
    saved: parts.find((part) => part.saved)?.saved,
    failed: parts.some((part) => part.failed),
  };
}
