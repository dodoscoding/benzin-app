import { levelReadings, readHistory } from '../db/history';
import { locale, t } from '../i18n';
import { number } from '../screens/trips';
import { readTyres, saveTyres } from '../weather/tyreStore';
import type { CarData, CarFuel, CarTyres } from './http';
import { levelFrom } from './reading';

/** Saves the car's value for the active car and says what happened. */
function saveCarFuel(value: CarFuel): string {
  const history = readHistory();
  if (!history) return t('Kaydedilemedi.');
  const reading = levelFrom(value, history.car.tankLitres, history.levelReadings, Date.now());
  const when = new Date(value.time).toLocaleString(locale());
  if (!reading) return t('Yeni veri yok. Aracın son bildirimi: {when}.', { when });
  if (levelReadings.add(reading)) return t('Kaydedilemedi.');
  return t('{litres} L kaydedildi. Aracın bildirim zamanı: {when}.', {
    litres: number(reading.level * history.car.tankLitres, 1),
    when,
  });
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
  return newer ? t('Lastik basınçları alındı.') : t('Lastik basınçlarında yeni veri yok.');
}

export function saveCarData({ fuel, tyres }: CarData, carId: number): string {
  return [fuel && saveCarFuel(fuel), tyres && saveCarTyres(tyres, carId)].filter(Boolean).join(' ');
}
