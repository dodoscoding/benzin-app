import {
  locale,
  t,
  type Text,
} from '../i18n'; /** Seyrüsefer is the road licence in Northern Cyprus. */
export const KINDS = ['seyrusefer', 'sigorta'] as const;
export type Kind = (typeof KINDS)[number];
export const KIND_NAMES: Record<Kind, Text> = { seyrusefer: 'Seyrüsefer', sigorta: 'Sigorta' };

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

/** Those that have come within their reminder's time, or have passed, the most urgent first. */
export function dueSoon<T extends DueDate>(dues: readonly T[], now: number): T[] {
  return dues
    .filter((due) => daysLeft(due.day, now) <= due.daysBefore)
    .sort((a, b) => a.day.localeCompare(b.day));
}

export const PREFIX = 'due-';
/** Starts the identifier of every reminder of this date, and of no other. */
export const dueKey = ({ carId, kind, day }: DueDate) => `${PREFIX}${carId}-${kind}-${day}-`;

export type Reminder = { identifier: string; title: string; body: string; at: number };

/** The reminders still to come: at the chosen time ahead, the day before and on the last day. */
export function reminders(dues: readonly NamedDueDate[], now: number): Reminder[] {
  return dues.flatMap((due) =>
    [...new Set([due.daysBefore, 1, 0])]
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
