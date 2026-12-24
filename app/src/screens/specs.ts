import { indexLabel, vehicleQuery } from '../garage/match';
import rows from './fuelSpecs.json';
export type Spec = {
  label: string;
  from: number;
  to: number;
  tank: number;
  average: number;
  range?: string;
};
let index: (Spec & ReturnType<typeof indexLabel>)[] | undefined;
function buildIndex() {
  const specs: Spec[] = rows
    .filter(([label, from]) => !(String(label).includes('1 Series (F20) 118i') && from === 2020))
    .map(([label, from, to, tank, average]) => ({
      label: String(label)
        .replace(/^BMW BMW /, 'BMW ')
        .replace('3 Series (E90)', '3 Series Sedan (E90)'),
      from: +from,
      to: +to || (String(label).includes('(E90)') && from === 2005 ? 2008 : 0),
      tank: +tank,
      average: +average,
    }));
  // Auto-Data C204 7G-Tronic Plus, ids 18864 and 44458. Midpoint of combined NEDC, rounded.
  specs.unshift(
    // F40 118i combined consumption ranges, Auto-Data generation 7146.
    ...(
      [
        ['140 HP · 6MT', 2019, 2020, 5.4, '5,0–5,7'],
        ['140 HP · 7AT', 2019, 2020, 5.4, '5,0–5,7'],
        ['136 HP · 6MT', 2020, 2024, 5.7, '5,5–5,9'],
        ['136 HP · 7AT', 2020, 2024, 5.1, '4,9–5,3'],
      ] as const
    ).map(([trim, from, to, average, range]) => ({
      label: 'BMW 1 Series 118i Hatchback (F40) ' + trim,
      from,
      to,
      tank: 42,
      average,
      range,
    })),
    {
      label: 'Mercedes-Benz C 180 Coupé (C204) 1.6 · 7G-Tronic Plus · Otomatik',
      from: 2012,
      to: 2015,
      tank: 59,
      average: 6.1,
      range: '5,8–6,3',
    },
    {
      label: 'Mercedes-Benz C 180 Coupé (C204) 1.8 · 7G-Tronic Plus · Otomatik',
      from: 2011,
      to: 2012,
      tank: 59,
      average: 6.8,
      range: '6,5–7,0',
    },
  );
  return specs.map((s) => ({ ...s, ...indexLabel(s.label) }));
}
export function findSpecs(query: string): Spec[] {
  const q = vehicleQuery(query);
  if (!q.searchable) return [];
  index ??= buildIndex();
  return index.filter(
    (s) => (!q.year || (s.from <= q.year && q.year <= (s.to || s.from))) && q.matches(s),
  );
}
export function queryFor(name: string, year?: number) {
  return [
    name
      .replace('C 180', 'C180')
      .replace('3 Series Sedan', '3 Series')
      .replace('Jazz / Fit', 'Jazz')
      .replace('Cherokee KL', 'Cherokee'),
    year,
  ]
    .filter(Boolean)
    .join(' ');
}
