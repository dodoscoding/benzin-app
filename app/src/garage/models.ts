import rows from './models.json';
import { indexLabel, vehicleQuery } from './match';
export type Model = { name: string; from: number; to: number; year?: number };
let index: (Model & ReturnType<typeof indexLabel>)[];
export function searchModels(query: string) {
  const q = vehicleQuery(query);
  if (!q.searchable) return [];
  index ??= rows.map(([label, from, to]) => ({
    name: String(label),
    from: +from,
    to: +to,
    ...indexLabel(String(label)),
  }));
  const seen = new Set<string>();
  const hits: Model[] = [];
  for (const row of index) {
    if (q.year && (!row.from || row.from > q.year || (row.to || row.from) < q.year)) continue;
    if (!q.matches(row) || seen.has(row.key)) continue;
    seen.add(row.key);
    hits.push({ name: row.name, from: row.from, to: row.to, year: q.year });
  }
  return hits;
}
