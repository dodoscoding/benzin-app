import { estimate } from 'fuel-engine';
import { it, expect } from 'vitest';
import {
  dateFields,
  hasDraft,
  isFull,
  levelTime,
  mask,
  parseEntry,
  pulledLitres,
  type Draft,
} from './entries';

const now = new Date(2026, 0, 1, 12).getTime();
const fill: Draft = { kind: 'fill', raw: '12,5', capacity: 50, full: false, fields: null };
const reading: Draft = {
  kind: 'reading',
  raw: '150',
  history: [
    { time: now, km: 200 },
    { time: now - 120000, km: 100 },
  ],
  fields: dateFields(new Date(now - 60000)),
};

it('saves at submit time, accepts Turkish and dot decimals, and preserves full or partial', () => {
  expect(parseEntry(fill, now)).toEqual({ entry: { time: now, litres: 12.5, full: false } });
  expect(parseEntry({ ...fill, raw: '50.0', full: true }, now)).toEqual({
    entry: { time: now, litres: 50, full: true },
  });
  // The filler neck holds fuel too.
  expect(parseEntry({ ...fill, raw: '55' }, now)).toHaveProperty('entry');
});
it('rejects malformed amounts and amounts beyond the tank', () => {
  for (const raw of ['', '0', '-1', '1.2.3', '2,', '3L', '55.01', '1e1'])
    expect(parseEntry({ ...fill, raw }, now)).toHaveProperty('error');
});
it('checks both adjacent odometer readings in an unsorted history', () => {
  expect(parseEntry(reading, now)).toEqual({ entry: { time: now - 60000, km: 150 } });
  for (const raw of ['99', '201', '0', '-1', '100.0', '1e2', ''])
    expect(parseEntry({ ...reading, raw }, now)).toHaveProperty('error');
  for (const raw of ['100', '200'])
    expect(parseEntry({ ...reading, raw }, now)).toHaveProperty('entry');
  expect(parseEntry({ ...reading, fields: null }, now)).toHaveProperty('error');
  expect(parseEntry({ ...reading, history: [], raw: '0' }, now)).toHaveProperty('entry');
});
it('rejects impossible or future local dates on either form and supports leap days', () => {
  for (const draft of [fill, reading]) {
    for (const fields of [
      { day: '29.02.2025', hour: '10:00' },
      { day: '01.01.2026', hour: '12:01' },
      { day: '31.12.2025', hour: '24:00' },
      { day: '', hour: '' },
    ]) {
      expect(parseEntry({ ...draft, fields }, now)).toHaveProperty('error');
    }
  }
  const fields = { day: mask('29022024', '.'), hour: mask('2359', ':') };
  expect(parseEntry({ ...fill, fields }, now)).toEqual({
    entry: { time: new Date(2024, 1, 29, 23, 59).getTime(), litres: 12.5, full: false },
  });
});
it('keeps the exact time the form was opened with until the driver changes it', () => {
  const start = now - 90_500; // 11:58:29.500, which the fields show as 11:58
  const fields = dateFields(new Date(start));
  expect(parseEntry({ ...fill, start, fields }, now)).toMatchObject({ entry: { time: start } });
  for (const [draft, time] of [
    [{ ...fill, start, fields: { ...fields, hour: '11:57' } }, now - 180_000],
    [{ ...fill, start, fields: null }, now],
  ] as const)
    expect(parseEntry(draft, now)).toMatchObject({ entry: { time } });
});
it('asks for a choice between full and partial when the form opened without one', () => {
  expect(parseEntry({ ...fill, full: null }, now)).toHaveProperty('error');
});
it('takes only the pump’s litres for a full fill-up', () => {
  for (const raw of ['', ' '])
    expect(parseEntry({ ...fill, raw, full: true }, now)).toEqual({
      error: 'Pompada yazan litreyi gir.',
    });
  expect(parseEntry({ ...fill, raw: '' }, now)).toEqual({
    error: 'Sıfırdan büyük bir litre değeri gir.',
  });
});
it('fills in half litres for a pull, and none for one to the very end', () => {
  // 10 of 50 L are in.
  expect(pulledLitres(0.53, 50, 10)).toBe(16.5);
  expect(pulledLitres(0.1, 50, 10)).toBe(0);
  expect(pulledLitres(1, 50, 10)).toBe(0);
});
it('stays full without litres, and after a pull to the end only when they nearly fill it', () => {
  expect(isFull(true, true, 0, 0.2)).toBe(true);
  expect(isFull(true, true, 33, 0.86)).toBe(true);
  expect(isFull(true, true, 16, 0.52)).toBe(false);
  // Said by the driver, not by the end of the tank.
  expect(isFull(true, false, 16, 0.52)).toBe(true);
  expect(isFull(null, false, 0, 0.2)).toBeNull();
  expect(isFull(false, false, 45, 1.1)).toBe(false);
});
it('has a purchase to keep once litres, full or a time were given', () => {
  const opened = { raw: '', full: false, startFull: false, fields: null };
  expect(hasDraft(opened)).toBe(false);
  expect(hasDraft({ ...opened, raw: '16' })).toBe(true);
  expect(hasDraft({ ...opened, full: true })).toBe(true);
  expect(hasDraft({ ...opened, full: false, startFull: null })).toBe(true);
  expect(hasDraft({ ...opened, fields: dateFields(new Date(now)) })).toBe(true);
});
it('dates the level just before a purchase with its own time, else now', () => {
  expect(levelTime(null, now)).toEqual({ time: now });
  expect(levelTime({ day: '31.12.2025', hour: '10:00' }, now)).toEqual({
    time: new Date(2025, 11, 31, 10).getTime() - 1,
  });
  expect(levelTime({ day: '31.02.2025', hour: '10:00' }, now)).toEqual({
    error: 'Geçerli bir tarih (GG.AA.YYYY) ve saat (SS:DD) gir.',
  });
  expect(levelTime({ day: '01.01.2026', hour: '12:01' }, now)).toEqual({
    error: 'Gelecekte bir tarih seçemezsin.',
  });
});
it('adds a kept purchase on top of the corrected level', () => {
  const fields = { day: '31.12.2025', hour: '10:00' };
  const saved = parseEntry({ ...fill, raw: '16', fields }, now);
  const level = levelTime(fields, now);
  if (!('entry' in saved && 'litres' in saved.entry && 'time' in level)) throw Error('refused');
  const { fuel } = estimate({
    car: { tankLitres: 50, averageConsumption: 7 },
    trips: [],
    odometerReadings: [],
    levelReadings: [{ time: level.time, level: 0.2 }],
    fillUps: [saved.entry],
  });
  expect(fuel?.litres).toBe(26);
});
it('reads an edited level reading, with its date and time', () => {
  const level: Draft = { kind: 'level', level: 0.45, fields: null };
  expect(parseEntry(level, now)).toEqual({ entry: { time: now, level: 0.45 } });
  const fields = { day: '31.12.2025', hour: '10:00' };
  expect(parseEntry({ ...level, level: 0, fields }, now)).toEqual({
    entry: { time: new Date(2025, 11, 31, 10).getTime(), level: 0 },
  });
  expect(parseEntry({ ...level, level: null }, now)).toEqual({
    error: 'Önce yakıtı göstergedeki yere kadar çek.',
  });
  expect(parseEntry({ ...level, fields: { day: '', hour: '' } }, now)).toEqual({
    error: 'Geçerli bir tarih (GG.AA.YYYY) ve saat (SS:DD) gir.',
  });
});
