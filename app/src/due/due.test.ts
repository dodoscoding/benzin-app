import { expect, it } from 'vitest';
import { daysLeft, dueSoon, leftText, reminders, toDay, fromDay, type NamedDueDate } from './due';

const due: NamedDueDate = {
  carId: 1,
  carName: 'C 200',
  kind: 'sigorta',
  day: '2027-03-31',
  daysBefore: 15,
};

it('reminds ahead, the day before and on the last day, at ten in the morning', () => {
  const planned = reminders([due], new Date(2027, 0, 1).getTime());
  expect(planned.map(({ at }) => at)).toEqual([
    new Date(2027, 2, 16, 10).getTime(),
    new Date(2027, 2, 30, 10).getTime(),
    new Date(2027, 2, 31, 10).getTime(),
  ]);
  expect(planned.map(({ title }) => title)).toEqual([
    'Sigorta 15 gün sonra bitiyor',
    'Sigorta yarın bitiyor',
    'Sigorta bugün bitiyor',
  ]);
  expect(planned[0].body).toBe('C 200 · Son gün 31 Mart 2027');
});

it('leaves out the reminders whose time has passed', () => {
  expect(reminders([due], new Date(2027, 2, 30, 10).getTime())).toHaveLength(1);
  expect(reminders([due], new Date(2027, 3, 1).getTime())).toEqual([]);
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
