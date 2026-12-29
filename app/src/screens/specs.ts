import { indexLabel, normalized, soldIn, vehicleQuery } from '../garage/match';
import rows from './fuelSpecs.json';
export type Spec = {
  label: string;
  from: number;
  to: number;
  tank: number;
  average: number;
  range?: string;
};

/** Japanese names, until there is real data for these models. */
export const SAME_CAR: Record<string, string> = {
  'Toyota Vitz': 'Toyota Yaris',
  'Nissan March': 'Nissan Micra',
  'Mazda Demio': 'Mazda 2',
  'Honda Fit': 'Honda Jazz',
  'Honda Vezel': 'Honda HR-V',
};

type Row = Spec & ReturnType<typeof indexLabel>;
let index: Row[] | undefined;
function buildIndex() {
  const specs: Spec[] = rows
    .filter(([label, from]) => !(String(label).includes('1 Series (F20) 118i') && from === 2020))
    .map(([label, from, to, tank, average]) => ({
      label: String(label)
        .replace(/^BMW BMW /, 'BMW ')
        .replace('3 Series (E90)', '3 Series Sedan (E90)'),
      from: +from,
      to:
        +to ||
        (String(label).includes('(E90)') && from === 2005 ? 2008 : 0) ||
        // The F40 took its place. Rows called F20 that start later are of that one.
        (/\(F2[01]\)/.test(String(label)) && +from < 2019 ? 2019 : 0),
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

/** The query with the name that the list uses for the car, or nothing when that is no other one. */
function listedName(query: string): string | undefined {
  const typed = normalized(query);
  for (const [name, same] of Object.entries(SAME_CAR)) {
    const [make, model] = normalized(name).split(' ');
    const listed = typed.replace(new RegExp(`(?:\\b${make}\\s+)?\\b${model}\\b`), same);
    if (listed !== typed) return listed;
  }
}

/** The rows of a search. "Demio" finds those of the Mazda 2, and only those. */
export function findSpecs(query: string): Spec[] {
  const hits = modelRows(query);
  const listed = hits.model.length || hits.other.length ? undefined : listedName(query);
  return listed ? modelRows(listed).model : [...hits.model, ...hits.other];
}

/** The rows of the very model apart from others with its words: "Mazda 2" also finds a CX-50 2.5L. */
function modelRows(query: string) {
  const q = vehicleQuery(query);
  const isModel = (row: Row) => row.key.includes(q.phrase);
  const rows = rowsFor(q);
  return { model: rows.filter(isModel), other: rows.filter((row) => !isModel(row)) };
}

function rowsFor(q: ReturnType<typeof vehicleQuery>): Row[] {
  if (!q.searchable) return [];
  index ??= buildIndex();
  const { year } = q;
  if (!year) return index.filter(q.matches);
  const hits = index.filter((s) => soldIn(year, s) && q.matches(s));
  // Those known to be sold that year come first: without an end year it is only likely.
  const isKnown = (s: Spec) => s.to > 0 || s.from === year;
  return [...hits.filter(isKnown), ...hits.filter((s) => !isKnown(s))];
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

/** The whole list, for the models that only it knows. */
export function allSpecs(): Spec[] {
  index ??= buildIndex();
  return index;
}
