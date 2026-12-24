import rows from './fuelSpecs.json';
export type Spec = {
  label: string;
  from: number;
  to: number;
  tank: number;
  average: number;
  range?: string;
};
const normalize = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .replace(/[^a-z0-9]/g, '');
let index: (Spec & { key: string })[] | undefined;
function buildIndex() {
  const specs: Spec[] = rows.map(([label, from, to, tank, average]) => ({
    label: String(label),
    from: +from,
    to: +to,
    tank: +tank,
    average: +average,
  }));
  // Auto-Data C204 7G-Tronic Plus, ids 18864 and 44458. Midpoint of combined NEDC, rounded.
  specs.unshift(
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
  return specs.map((s) => ({ ...s, key: normalize(s.label) }));
}
export function findSpecs(query: string) {
  const words = query.split(/\s+/).map(normalize).filter(Boolean);
  const year = words.find((w) => /^(19|20)\d\d$/.test(w));
  const tokens = words.filter((w) => w !== year).map((w) => (w === 'vw' ? 'volkswagen' : w));
  if (tokens.join('').length < 2) return [];
  index ??= buildIndex();
  return index.filter(
    (s) =>
      (!year || (s.from <= +year && +year <= (s.to || s.from))) &&
      tokens.every((t) => s.key.includes(t)),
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
