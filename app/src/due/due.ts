import {
  locale,
  t,
  type Text,
} from '../i18n'; /** Seyrüsefer is the road licence in Northern Cyprus. */
export const KINDS = ['seyrusefer', 'sigorta'] as const;
export type Kind = (typeof KINDS)[number];
export const KIND_NAMES: Record<Kind, Text> = { seyrusefer: 'Seyrüsefer', sigorta: 'Sigorta' };

export const KIND_ICONS = { seyrusefer: 'licence', sigorta: 'shield' } as const;

/** How many days ahead the first reminder can come. */
export const LEADS = [7, 15, 30] as const;
export const DEFAULT_LEAD = 15;

/** `day` is the last valid day, YYYY-MM-DD, so that it is the same day in every time zone. */
export type DueDate = { carId: number; kind: Kind; day: string; daysBefore: number };
export type NamedDueDate = DueDate & { carName: string };

const NOTIFY_HOUR = 10;

export function toDay(date: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/** A moment on that day in the phone's time zone, `daysBefore` days earlier. */
export function fromDay(day: string, daysBefore = 0, hour = 12): Date {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date - daysBefore, hour);
}

/** Calendar days until the day. Negative once it has passed. */
export function daysLeft(day: string, now: number): number {
  const utc = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return (utc(fromDay(day)) - utc(new Date(now))) / 86_400_000;
}

export function leftText(days: number): string {
  if (days < 0) return t('{n} gün önce bitti', { n: -days });
  if (days === 0) return t('bugün bitiyor');
  if (days === 1) return t('yarın bitiyor');
  return t('{n} gün kaldı', { n: days });
}

/** Whether it has come within its reminder's time, or has passed. */
export const isDueSoon = ({ day, daysBefore }: DueDate, now: number) =>
  daysLeft(day, now) <= daysBefore;

/** The time left as the pages show it: a large number or word, with small words beside it. */
export function timeLeft(days: number): { big: string; small: string } {
  if (days === 0) return { big: t('Bugün'), small: t('bitiyor') };
  if (days === 1) return { big: t('Yarın'), small: t('bitiyor') };
  if (days > 0) return { big: String(days), small: t('gün kaldı') };
  // The number stands on its own, so English needs the words for one day as a text of their own.
  return { big: String(-days), small: days === -1 ? t('gün önce bitti|bir') : t('gün önce bitti') };
}

/** The last day itself is not over yet. */
export type Tone = 'over' | 'near' | 'far';
export function toneOf(due: DueDate, now: number): Tone {
  if (daysLeft(due.day, now) < 0) return 'over';
  return isDueSoon(due, now) ? 'near' : 'far';
}

/**
 * The last day after renewing: a year after the old one, or after today once that has passed. The
 * driver checks it.
 */
export function renewedDay(day: string, now: number): string {
  const from = daysLeft(day, now) < 0 ? toDay(new Date(now)) : day;
  const [year, month, date] = from.split('-').map(Number);
  // 29 February becomes the 28th, not 1 March.
  const last = new Date(year + 1, month, 0).getDate();
  return toDay(new Date(year + 1, month - 1, Math.min(date, last), 12));
}

/** Those due soon, the most urgent first. */
export function dueSoon<T extends DueDate>(dues: readonly T[], now: number): T[] {
  return dues
    .filter((due) => isDueSoon(due, now))
    .sort((a, b) => a.day.localeCompare(b.day));
}

export const PREFIX = 'due-';
/** Starts the identifier of every reminder of this date, and of no other. */
export const dueKey = ({ carId, kind, day }: DueDate) => `${PREFIX}${carId}-${kind}-${day}-`;

/** The car of the date a reminder is for, by its identifier. Undefined for any other notification. */
export function dueCarId(identifier: string): number | undefined {
  // The reminders that phones have scheduled already carry nothing else.
  const found = new RegExp(`^${PREFIX}(\\d+)-(?:${KINDS.join('|')})-`).exec(identifier);
  return found ? Number(found[1]) : undefined;
}

/** The car of the tapped reminder first, else the active one. */
export function carsFirst<T extends { id: number }>(
  cars: readonly T[],
  tapped: number | undefined,
  active: number,
): T[] {
  const first = cars.some(({ id }) => id === tapped) ? tapped : active;
  return [...cars].sort((a, b) => Number(b.id === first) - Number(a.id === first));
}

export type Reminder = { identifier: string; title: string; body: string; at: number };

/**
 * The reminders still to come: at the chosen time ahead, the day before, on the last day, and a day
 * and a week after it.
 */
export function reminders(dues: readonly NamedDueDate[], now: number): Reminder[] {
  return dues.flatMap((due) =>
    [...new Set([due.daysBefore, 1, 0, -1, -7])]
      .map((before) => ({
        identifier: dueKey(due) + before,
        title: `${t(KIND_NAMES[due.kind])} ${before > 1 ? t('{n} gün sonra bitiyor', { n: before }) : leftText(before)}`,
        body: t('{car} · Son gün {day}', {
          car: due.carName,
          day: fromDay(due.day).toLocaleDateString(locale(), {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          }),
        }),
        at: fromDay(due.day, before, NOTIFY_HOUR).getTime(),
      }))
      .filter(({ at }) => at > now),
  );
}
