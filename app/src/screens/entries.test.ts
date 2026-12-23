import { it, expect } from 'vitest';
import { dateFields, mask, parseEntry, type Draft } from './entries';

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
