import catalog from './catalog.json';
import { indexLabel, vehicleQuery } from './match';

function key(text: string) {
  return indexLabel(text.replace(/\bvw\b/i, 'Volkswagen')
    .replace(/mercedes(?:[ -]benz)?/i, 'Mercedes')
    .replace(/\b([1-8]) serisi\b/i, '$1 series')).key;
}

const photos = catalog.map(car => ({
  car, full: key(car.name), model: key(car.name.slice(car.name.indexOf(' ') + 1)),
}));

export function autoPhoto(label: string, year?: number) {
  const target = year ?? vehicleQuery(label).year;
  const exact = photos.find(p => p.full === key(label));
  if (exact) return exact.car;
  const query = key(label.replace(/peugeot 2008/i, 'Peugeot2008').replace(/\b(?:19|20)\d{2}\b/g, ''));
  if (!query) return;
  if (/^bmw(?:1series)?118i.*f40/.test(query)) return photos.find(p => p.full === 'bmw118ihatchbackf40')?.car;
  const matches = photos.filter(({full, model}) =>
    query.startsWith(full) ||
    (full === 'audia3sportback' && query.startsWith('audia3')) ||
    (full === 'bmw3seriessedan' && /^bmw(3series|3\d\d[di])/.test(query)) ||
    (full === 'hondajazzfit' && query.startsWith('hondajazz')) || (model.length >= 2 && query === model));
  if (!matches.length) return;
  const distance = (y: number) => target ? Math.abs(y - target) : -y;
  return matches.sort((a,b) => Number(b.full === query) - Number(a.full === query)
    || b.full.length - a.full.length || distance(a.car.year) - distance(b.car.year))[0].car;
}
