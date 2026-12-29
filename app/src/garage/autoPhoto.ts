import catalog from './catalog.json';
import { indexLabel, normalized, sameGeneration, vehicleQuery } from './match';

const spelledOut = (text: string) => text.replace(/\bvw\b/i, 'Volkswagen')
  .replace(/mercedes(?:[ -]benz)?/i, 'Mercedes')
  .replace(/\b([1-8]) serisi\b/i, '$1 series')
  .replace(/^bmw\s+bmw\s+/i, 'BMW ');
const key = (text: string) => indexLabel(spelledOut(text)).key;

/**
 * Cars that are called like another one with a word added, but look nothing like it. They get the
 * general picture of their body type.
 */
const OTHER_CARS = new RegExp(
  '^(?:' +
    [
      'ford mustang mach-?e',
      'ford explorer ev',
      'ford focus c-?max',
      'ford transit (?:connect|courier|custom)',
      'byd seal (?:u|5|6|7)',
      'citroen c3 (?:aircross|picasso|pluriel)',
      'citroen c4 (?:aircross|cactus|picasso|spacetourer)',
      '(?:land rover )?range rover (?:evoque|sport|velar)',
      'renault megane scenic',
      'toyota (?:avensis|corolla|yaris) verso',
    ].join('|') +
    ')\\b',
);

/** Whether the name is of a car that is called like another one and is none of its kind. */
export const isOtherCar = (name: string) => OTHER_CARS.test(normalized(name).trim());

/** Whether the name goes on in the same word or number after so many characters: 323 is no 3. */
function goesOn(label: string, length: number) {
  let end = 0;
  for (const word of normalized(label).split(/[^a-z0-9]+/)) {
    const cut = length - end;
    end += word.length;
    if (end > length) return cut > 0 && /\d\d|[a-z][a-z]/.test(word.slice(cut - 1, cut + 1));
  }
  return false;
}

const photos = catalog.map(car => ({
  car, full: key(car.name), model: key(car.name.slice(car.name.indexOf(' ') + 1)),
}));

type Dated = { year: number; from?: number; to?: number };

export function autoPhoto(label: string, year?: number) {
  const target = year ?? vehicleQuery(label).year;
  const distance = (y: number) => target ? Math.abs(y - target) : -y;
  const nearest = (a: Dated, b: Dated) =>
    (target ? Number(sameGeneration(b, target)) - Number(sameGeneration(a, target)) : 0) ||
    distance(a.year) - distance(b.year);
  const exact = photos.filter(p => p.full === key(label)).map(p => p.car).sort(nearest)[0];
  if (exact) return exact;
  const name = label.replace(/peugeot 2008/i, 'Peugeot2008').replace(/\b(?:19|20)\d{2}\b/g, '');
  const query = key(name);
  if (!query || isOtherCar(name)) return;
  if (/^bmw(?:1series)?118i.*f40/.test(query)) return photos.find(p => p.full === 'bmw118ihatchbackf40')?.car;
  const matches = photos.filter(({full, model}) =>
    (query.startsWith(full) && !goesOn(spelledOut(name), full.length)) ||
    (full === 'audia3sportback' && query.startsWith('audia3')) ||
    (full === 'bmw3seriessedan' && /^bmw(3series|3\d\d[di])/.test(query)) ||
    (full === 'hondajazzfit' && query.startsWith('hondajazz')) || (model.length >= 2 && query === model));
  if (!matches.length) return;
  return matches.sort((a,b) => Number(b.full === query) - Number(a.full === query)
    || b.full.length - a.full.length || nearest(a.car, b.car))[0].car;
}
