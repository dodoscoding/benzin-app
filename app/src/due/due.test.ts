import { expect, it } from 'vitest';
import {
  carsFirst,
  daysLeft,
  dueCarId,
  dueKey,
  dueSoon,
  isDueSoon,
  leftText,
  reminders,
  renewedDay,
  toDay,
  fromDay,
  timeLeft,
  toneOf,
  type NamedDueDate,
} from './due';
import { setLanguage } from '../i18n';

const due: NamedDueDate = {
  carId: 1,
  carName: 'C 200',
  kind: 'sigorta',
  day: '2027-03-31',
  daysBefore: 15,
};

it('reminds ahead, the day before, on the last day and after it, at ten in the morning', () => {
  const planned = reminders([due], new Date(2027, 0, 1).getTime());
  expect(planned.map(({ at }) => at)).toEqual([
    new Date(2027, 2, 16, 10).getTime(),
    new Date(2027, 2, 30, 10).getTime(),
    new Date(2027, 2, 31, 10).getTime(),
    new Date(2027, 3, 1, 10).getTime(),
    new Date(2027, 3, 7, 10).getTime(),
  ]);
  expect(planned.map(({ title }) => title)).toEqual([
    'Sigorta 15 gün sonra bitiyor',
    'Sigorta yarın bitiyor',
    'Sigorta bugün bitiyor',
    'Sigorta 1 gün önce bitti',
    'Sigorta 7 gün önce bitti',
  ]);
  // Phones have the first three scheduled under these already.
  expect(planned.slice(0, 3).map(({ identifier }) => identifier)).toEqual([
    'due-1-sigorta-2027-03-31-15',
    'due-1-sigorta-2027-03-31-1',
    'due-1-sigorta-2027-03-31-0',
  ]);
  expect(planned.every(({ identifier }) => identifier.startsWith(dueKey(due)))).toBe(true);
  expect(new Set(planned.map(({ identifier }) => identifier)).size).toBe(5);
  expect(planned[0].body).toBe('C 200 · Son gün 31 Mart 2027');
});

it('leaves out the reminders whose time has passed', () => {
  expect(reminders([due], new Date(2027, 2, 30, 10).getTime())).toHaveLength(3);
  expect(reminders([due], new Date(2027, 3, 7, 10).getTime())).toEqual([]);
});

it('counts calendar days, whatever the time of day', () => {
  expect(daysLeft('2027-03-31', new Date(2027, 2, 30, 23, 59).getTime())).toBe(1);
  expect(daysLeft('2027-03-31', new Date(2027, 2, 31, 0, 1).getTime())).toBe(0);
  expect(leftText(daysLeft('2027-03-31', new Date(2027, 3, 3).getTime()))).toBe('3 gün önce bitti');
  expect(toDay(fromDay('2027-03-31'))).toBe('2027-03-31');
});

it('shows a date from its first reminder on, the most urgent first', () => {
  const other: NamedDueDate = { ...due, kind: 'seyrusefer', day: '2027-03-20' };
  expect(dueSoon([due, other], new Date(2027, 2, 15).getTime())).toEqual([other]);
  expect(dueSoon([due, other], new Date(2027, 2, 16).getTime())).toEqual([other, due]);
  expect(dueSoon([due], new Date(2027, 4, 1).getTime())).toEqual([due]);
});

it('reads the car from the identifier of its reminders, and from no other', () => {
  expect(dueCarId('due-2-sigorta-2027-03-31-15')).toBe(2);
  expect(dueCarId('due-12-seyrusefer-2027-03-31--7')).toBe(12);
  expect(dueCarId('station-question-3')).toBeUndefined();
  expect(dueCarId('due-2')).toBeUndefined();
});

it('puts the tapped car first, else the active one', () => {
  const cars = [{ id: 1 }, { id: 2 }, { id: 3 }];
  const order = (tapped?: number) => carsFirst(cars, tapped, 2).map(({ id }) => id);
  expect(order(3)).toEqual([3, 1, 2]);
  expect(order()).toEqual([2, 1, 3]);
  expect(order(9)).toEqual([2, 1, 3]); // removed meanwhile
});

it('is due soon from the first reminder on, and once passed', () => {
  expect(isDueSoon(due, new Date(2027, 2, 15).getTime())).toBe(false);
  expect(isDueSoon(due, new Date(2027, 2, 16).getTime())).toBe(true);
  expect(isDueSoon(due, new Date(2027, 4, 1).getTime())).toBe(true);
});

it('renews a date by a year, from today once it has passed', () => {
  const on = new Date(2027, 2, 20).getTime();
  expect(renewedDay('2027-03-31', on)).toBe('2028-03-31');
  expect(renewedDay('2027-03-20', new Date(2027, 2, 20, 23).getTime())).toBe('2028-03-20');
  expect(renewedDay('2026-01-10', on)).toBe('2028-03-20');
  expect(renewedDay('2028-02-29', on)).toBe('2029-02-28');
});

it('splits the time left into a large part and small words', () => {
  expect(timeLeft(143)).toEqual({ big: '143', small: 'gün kaldı' });
  expect(timeLeft(0)).toEqual({ big: 'Bugün', small: 'bitiyor' });
  expect(timeLeft(1)).toEqual({ big: 'Yarın', small: 'bitiyor' });
  expect(timeLeft(-3)).toEqual({ big: '3', small: 'gün önce bitti' });
});

it('splits it in English too, with one day apart from more', () => {
  setLanguage('en');
  try {
    expect(timeLeft(143)).toEqual({ big: '143', small: 'days left' });
    expect(timeLeft(0)).toEqual({ big: 'Today', small: 'last day' });
    expect(timeLeft(1)).toEqual({ big: 'Tomorrow', small: 'last day' });
    expect(timeLeft(-1)).toEqual({ big: '1', small: 'day overdue' });
    expect(timeLeft(-3)).toEqual({ big: '3', small: 'days overdue' });
  } finally {
    setLanguage('tr');
  }
});

it('is far, then near from the first reminder, and over only after the last day', () => {
  expect(toneOf(due, new Date(2027, 2, 15).getTime())).toBe('far');
  expect(toneOf(due, new Date(2027, 2, 16).getTime())).toBe('near');
  expect(toneOf(due, new Date(2027, 2, 31, 23, 59).getTime())).toBe('near');
  expect(toneOf(due, new Date(2027, 3, 1, 0, 1).getTime())).toBe('over');
});
