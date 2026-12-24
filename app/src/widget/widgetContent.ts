import { fuelState } from '../fuel/fuelState';
import type { CarHistory } from '../fuel/historySource';
import { fuelDisplay, tankDisplay, updateStamp, updateText } from '../screens/main';
import { number } from '../screens/trips';

/** What the widget is sent while there is no car. */
export const NO_CAR = { label: 'Aracını eklemek için aç' };

/**
 * What the widget says at the time `now`. The widget calculates nothing, so every text is made
 * here, with the main screen's own functions.
 */
export function widgetContent(history: CarHistory, now: number) {
  const { estimate, updatedAt } = fuelState(history);
  const { name, bodyType, tankLitres } = history.car;
  const { low, km } = fuelDisplay(estimate.fuel, tankLitres);
  const { percent, target } = tankDisplay(estimate.fuel?.litres ?? null, tankLitres);
  // An unknown level has no numbers, only the car's name and that it is unknown.
  const known = km !== null;
  const stamp = known ? updateStamp(updatedAt, now) : null;
  // What is missing is an empty text: the widget's store refuses a null, and with it everything.
  const label = [
    name,
    !known && 'yakıt seviyesi bilinmiyor',
    low && 'az yakıt',
    known && 'tahmini menzil yaklaşık ' + number(km) + ' km',
    known && 'depo yüzde ' + percent?.slice(1) + ' dolu',
    stamp && 'güncelleme ' + stamp,
  ];
  return {
    name,
    bodyType,
    low,
    range: known ? '~' + number(km) : '',
    percent: percent ?? '',
    /** How much of the car is filled, from 0 to 1. */
    level: target,
    updated: (known && updateText(updatedAt, now)) || '',
    stamp: stamp ?? '',
    /** Shown in place of the numbers. */
    note: known ? '' : 'Yakıt seviyesi bilinmiyor',
    /** The whole widget for VoiceOver, as one sentence. */
    label: label.filter(Boolean).join(', '),
  };
}

export type WidgetContent = ReturnType<typeof widgetContent>;
