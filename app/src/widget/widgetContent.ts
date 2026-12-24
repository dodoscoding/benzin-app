import { fuelState } from '../fuel/fuelState';
import type { CarHistory } from '../fuel/historySource';
import { tankPercent } from '../screens/fuelPage';
import { fuelDisplay, tankDisplay, updateStamp, updateText } from '../screens/main';
import { number } from '../screens/trips';

/** What the widget is sent while there is no car. */
export const NO_CAR = { label: 'Aracını eklemek için aç' };

/**
 * What the widget says at the time `now`. The widget calculates nothing, so every text is made
 * here, with the main screen's own functions. Only NO_CAR's text stands in the widget too, for
 * when it has no props.
 */
export function widgetContent(history: CarHistory, now: number) {
  const { estimate, updatedAt } = fuelState(history);
  const { name, tankLitres } = history.car;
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
    estimate.fuel && 'depo yüzde ' + tankPercent(estimate.fuel.litres, tankLitres) + ' dolu',
    stamp && 'güncelleme ' + stamp,
  ];
  return {
    name,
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

/**
 * The content from `now` on, with the times at which its texts change by themselves: "dün" from the
 * next midnight, the date from the one after, and the year from new year. They are sent in advance,
 * because the app may not run by then.
 */
export function widgetTimeline(history: CarHistory, now: number) {
  const first = { at: now, content: widgetContent(history, now) };
  const today = new Date(now);
  // Calendar days, not 24 hours: the day the clocks change is shorter or longer.
  const midnight = (days: number) =>
    new Date(today.getFullYear(), today.getMonth(), today.getDate() + days).getTime();
  const updatedAt = fuelState(history).updatedAt ?? now;
  const newYear = new Date(new Date(updatedAt).getFullYear() + 1, 0, 1).getTime();
  const times = [midnight(1), midnight(2), newYear].filter((at) => at > now).sort((a, b) => a - b);
  const entries = [first];
  for (const at of times) {
    const content = widgetContent(history, at);
    if (content.label !== entries.at(-1)!.content.label) entries.push({ at, content });
  }
  return entries;
}

export type WidgetContent = ReturnType<typeof widgetContent>;
