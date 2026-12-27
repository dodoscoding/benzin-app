import type { FillUp, LevelReading, OdometerReading } from 'fuel-engine';
import { fillUpProblem, levelProblem, odometerProblem, type LevelProblem } from '../db/rules';
import type { EntryProblem } from '../fuel/historySource';
import type { AnswerProblem } from '../stations/stationQuestions';
import { t, type Text } from '../i18n';

export type Reading = OdometerReading;
export type Fill = FillUp;
export type Entry = Fill | Reading | LevelReading;
export type Fields = { day: string; hour: string };
/**
 * `start` is the time the form was opened with. The fields show it without its seconds.
 * `full` is null while the driver still has to choose.
 */
export type Draft = { fields: Fields | null; start?: number } & (
  | { kind: 'fill'; raw: string; full: boolean | null; capacity: number }
  | { kind: 'reading'; raw: string; history: readonly Reading[] }
  | { kind: 'level'; level: number | null }
);

export const MESSAGES: Record<EntryProblem | LevelProblem | AnswerProblem | 'notFound', Text> = {
  notFound: 'Bu kayıt artık mevcut değil.',
  noCar: 'Önce araç bilgilerini kaydet.',
  invalidTime: 'Geçerli bir tarih (GG.AA.YYYY) ve saat (SS:DD) gir.',
  futureTime: 'Gelecekte bir tarih seçemezsin.',
  invalidLitres: 'Sıfırdan büyük bir litre değeri gir.',
  moreThanTank: 'Yakıt miktarı depo kapasitesini aşamaz.',
  invalidLevel: 'Önce yakıtı göstergedeki yere kadar çek.',
  invalidKm: 'Kilometreyi negatif olmayan bir tam sayı olarak gir.',
  differentKmAtSameTime: 'Bu saatte farklı bir kilometre kaydı var.',
  lowerThanPrevious: 'Kilometre önceki kayıttan düşük olamaz.',
  higherThanNext: 'Kilometre sonraki kayıttan yüksek olamaz.',
  questionClosed: 'Bu soru kapandı. Yakıt aldıysan “Yakıt ekle” ile kaydet.',
};

/** A typed amount with a decimal comma or point, or NaN when it is anything else. */
export function decimal(text: string) {
  const raw = text.trim();
  return /^\d+([.,]\d+)?$/.test(raw) ? Number(raw.replace(',', '.')) : NaN;
}

/** A tank pulled to its end still counts as full when the typed litres fill it this far. */
const NEARLY_FULL = 0.85;

/** Whether the form's fill-up is full. `filled` is how full the typed litres make the tank. */
export const isFull = (chosen: boolean | null, pulled: boolean, litres: number, filled: number) =>
  chosen && pulled && litres > 0 ? filled >= NEARLY_FULL : chosen;

/**
 * The litres a pull fills in, in half litres, which a finger can stop at. None at the very end: that
 * would be the estimate, and only the pump's litres may teach consumption.
 */
export const pulledLitres = (to: number, capacity: number, litresNow: number) =>
  to >= 1 ? 0 : Math.round(Math.max(0, to * capacity - litresNow) * 2) / 2;

/** Whether the fill form holds a purchase that would be lost by closing it. */
export const hasDraft = (draft: {
  raw: string;
  full: boolean | null;
  startFull: boolean | null;
  fields: Fields | null;
}) => draft.raw.trim() !== '' || draft.full !== draft.startFull || draft.fields !== null;

/**
 * When a level holds that was read before the purchase being typed. A purchase with its own date
 * comes right after it, as the engine lets a level at the same moment win over a fill-up.
 */
export function levelTime(fields: Fields | null, now: number): { time: number } | { error: string } {
  if (!fields) return { time: now };
  const time = entryTime(fields, now) - 1;
  const problem = levelProblem({ time: time + 1, level: 0 }, now);
  return problem ? { error: t(MESSAGES[problem]) } : { time };
}

/** Reads what was typed. Storage applies the same rules again when it saves the entry. */
export function parseEntry(draft: Draft, now: number): { entry: Entry } | { error: string } {
  const { fields, start } = draft;
  const unchanged = fields && start !== undefined && isSameMinute(fields, start);
  const time = unchanged ? start : entryTime(fields, now);
  if (draft.kind === 'fill') {
    const { full } = draft;
    const entry = { time, litres: decimal(draft.raw), full: full ?? false };
    if (full && !draft.raw.trim()) return { error: t('Pompada yazan litreyi gir.') };
    const problem = fillUpProblem(entry, draft.capacity, now);
    if (problem) return { error: t(MESSAGES[problem]) };
    return full === null ? { error: t('Depo doldu mu, kısmi alım mı? Birini seç.') } : { entry };
  }
  if (draft.kind === 'level') {
    const entry = { time, level: draft.level ?? NaN };
    const problem = levelProblem(entry, now);
    return problem ? { error: t(MESSAGES[problem]) } : { entry };
  }
  const raw = draft.raw.trim();
  const entry = { time, km: /^\d+$/.test(raw) ? Number(raw) : NaN };
  const problem = odometerProblem(entry, draft.history, now);
  return problem ? { error: t(MESSAGES[problem]) } : { entry };
}

export function mask(raw: string, sep: '.' | ':') {
  const digits = raw.replace(/[^0-9]/g, '').slice(0, sep === '.' ? 8 : 4);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join(sep);
}
const pad = (n: number) => String(n).padStart(2, '0');

export function dateFields(d: Date) {
  return {
    day: [pad(d.getDate()), pad(d.getMonth() + 1), d.getFullYear()].join('.'),
    hour: [pad(d.getHours()), pad(d.getMinutes())].join(':'),
  };
}

const isSameMinute = (fields: Fields, time: number) => {
  const { day, hour } = dateFields(new Date(time));
  return fields.day === day && fields.hour === hour;
};

/** The typed local time, or NaN when there is no such date or time. */
function entryTime(fields: Fields | null, now: number) {
  if (!fields) return now;
  const [day, month, year] = fields.day.split('.').map(Number);
  const [hour, minute] = fields.hour.split(':').map(Number);
  const value = new Date(year, month - 1, day, hour, minute);
  const formatted = dateFields(value);
  const exists = formatted.day === fields.day && formatted.hour === fields.hour;
  return exists ? value.getTime() : NaN;
}
