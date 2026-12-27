import { expect, it } from 'vitest';
import { records } from './records';
it('keeps entries with matching table ids and sorts newest first without changing storage order', () => {
  const first = { id: 1, time: 1, litres: 10, full: false },
    last = { ...first, id: 2, time: 3 },
    km = { id: 1, time: 2, km: 38000 },
    level = { id: 1, time: 4, level: 0.5 };
  const h = { fillUps: [first, last], odometerReadings: [km], levelReadings: [level] };
  expect(records(h, 'all')).toEqual([level, last, km, first]);
  expect(records(h, 'level')).toEqual([level]);
  expect(records(h, 'reading')).toEqual([km]);
  expect(records(h, 'fill')).toEqual([last, first]);
  expect(h.fillUps).toEqual([first, last]);
});
