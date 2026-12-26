// What setup knows about a car: the models to search, their years, engines and pictures.
import type { BodyType } from '../db/rules';
import { autoPhoto, isOtherCar } from '../garage/autoPhoto';
import { localOrder } from '../garage/browse';
import catalog from '../garage/catalog.json';
import { indexLabel, vehicleQuery } from '../garage/match';
import popular from '../garage/popular.json';
import { allSpecs, findSpecs, queryFor, type Spec } from '../screens/specs';
import { readEngine, type Engine } from './engines';
import { alternatives, plainName, readLabel, startsWith, words } from './labels';

export type { Engine };

/** `same` is the name the car is sold under elsewhere, whose fuel data it uses. */
export type CarModel = { name: string; same?: string };

/** Japanese names, until there is real data for these models. */
const SAME_CAR: Record<string, string> = {
  'Toyota Vitz': 'Toyota Yaris',
  'Nissan March': 'Nissan Micra',
  'Mazda Demio': 'Mazda 2',
  'Honda Fit': 'Honda Jazz',
  'Honda Vezel': 'Honda HR-V',
};

/** The other name of a car that uses its fuel data, if it has one. */
export const sameCar = (name: string): string | undefined => SAME_CAR[name];

/** The app only estimates fuel. */
const ELECTRIC =
  /^(?:tesla .*|nissan leaf|hyundai ioniq 5|kia ev6|volkswagen id\.\d|byd (?:atto 3|seal|dolphin|seagull))$/i;

/** A catalog name without its body and trim, and both names of a car that has two. */
function modelNames(catalogName: string): string[] {
  const name = catalogName
    .replace(/ \([^)]*\)/g, '')
    .replace(/ (?:Sedan|Sportback|Si|ST|RS|KL)$/, '')
    .replace(/^BMW 118i Hatchback$/, 'BMW 1 Series');
  const pair = name.match(/^(.+) (\S+) \/ (\S+)$/);
  return pair ? [`${pair[1]} ${pair[2]}`, `${pair[1]} ${pair[3]}`] : [name];
}

/** `common` are the models of the catalog and the popular list, which come first. */
type Known = CarModel & { words: string[]; common?: boolean };
let known: Known[] | undefined;

function buildModels(): Known[] {
  const models = new Map<string, Known>();
  const add = (name: string) => {
    const key = indexLabel(name).key;
    if (!models.has(key) && !ELECTRIC.test(name))
      models.set(key, { name, same: SAME_CAR[name], words: words(name) });
  };
  for (const car of catalog) modelNames(car.name).forEach(add);
  for (const { make, model } of popular) add(`${make} ${model}`);

  // Then the models that only the fuel list knows.
  const listed = [...models.values()];
  for (const model of listed) model.common = true;
  // By their first word, as every row is compared with them.
  const byMake = new Map<string, Known[]>();
  for (const model of listed)
    byMake.set(model.words[0], [...(byMake.get(model.words[0]) ?? []), model]);
  const derived = new Map<string, { name: string; words: string[] }>();
  for (const { label } of allSpecs()) {
    const { make, head } = readLabel(label);
    // One row's model is a page's title.
    if (!head || head.startsWith('2019 Photos')) continue;
    const full = alternatives(`${make} ${head}`).map(words);
    const covered = full.some(
      (own) =>
        byMake.get(own[0])?.some((m) => startsWith(own, m.words)) && !isOtherCar(own.join(' ')),
    );
    if (covered) continue;
    const name = `${make} ${plainName(head)}`;
    derived.set(indexLabel(name).key, { name, words: words(name) });
  }
  const names = [...derived.values()];
  for (const { name, words: own } of names) {
    // "Logan MCV" is a Logan, but "C4 Picasso" is no C4.
    const longer = names.some((m) => m.words.length < own.length && startsWith(own, m.words));
    if (!longer || isOtherCar(name)) add(name);
  }
  return [...models.values()];
}

const allModels = () => (known ??= buildModels());

const rank = (name: string) =>
  localOrder.includes(name) ? localOrder.indexOf(name) : localOrder.length;

export function findModels(query: string): CarModel[] {
  const q = vehicleQuery(query);
  if (!q.searchable) return [];
  const matches = (name: string) =>
    q.matches(indexLabel(name)) || q.matches(indexLabel(name.replace('Mercedes-Benz', 'Mercedes')));
  return allModels()
    .filter((m) => matches(m.name) || (m.same !== undefined && matches(m.same)))
    .sort(
      (a, b) =>
        rank(a.name) - rank(b.name) ||
        Number(!a.common) - Number(!b.common) ||
        a.name.localeCompare(b.name),
    )
    .map(({ name, same }) => (same ? { name, same } : { name }));
}

/** Its rows name it by engine, so the fuel list's own search finds them. */
const SEARCHED = ['Mercedes-Benz C 180 Coupé'];

/** The fuel list's rows of a model, each with what follows the model's name in it. */
function rowsOf(name: string, year?: number): { spec: Spec; body: string }[] {
  if (SEARCHED.includes(name))
    return findSpecs(queryFor(name, year)).map((spec) => ({
      spec,
      body: readLabel(spec.label)
        .head.replace(/^.*coup(?:e|é)/i, '')
        .trim(),
    }));
  const data = SAME_CAR[name] ?? name;
  const model = words(data);
  const longer = allModels().filter(
    (m) => m.words.length > model.length && startsWith(m.words, model),
  );
  const rows = findSpecs([data.split(' ')[0], year].filter(Boolean).join(' '));
  return rows.flatMap((spec) => {
    const { make, head } = readLabel(spec.label);
    if (isOtherCar(`${make} ${head}`) && !isOtherCar(data)) return [];
    const full = alternatives(`${make} ${head}`).find((alternative) => {
      const own = words(alternative);
      return startsWith(own, model) && !longer.some((m) => startsWith(own, m.words));
    });
    return full ? [{ spec, body: full.split(' ').slice(model.length).join(' ') }] : [];
  });
}

/** The engines of a model in a year, those of the plain model first. */
export function enginesOf(name: string, year: number): Engine[] {
  const shown = new Map<string, Engine>();
  for (const { spec, body } of rowsOf(name, year)) {
    const engine = readEngine(spec, body);
    const { title, fuel, gearbox, hp, tank, average } = engine;
    const reads = [title, fuel, gearbox, hp, engine.body, tank, average].join('|');
    if (!shown.has(reads)) shown.set(reads, engine);
  }
  return [...shown.values()].sort((a, b) => Number(a.body !== '') - Number(b.body !== ''));
}

/** Old enough for any car still on the road, where the list doesn't go back further. */
const OLDEST = 1995;

/** The years to choose from, newest first. */
export function yearsOf(name: string, now: number): number[] {
  const first = Math.min(OLDEST, ...rowsOf(name).map(({ spec }) => spec.from || OLDEST));
  return Array.from({ length: now - first + 1 }, (_, i) => now - i);
}

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const half = sorted.length >> 1;
  return sorted.length % 2 ? sorted[half] : Math.round((sorted[half - 1] + sorted[half]) * 5) / 10;
};

/** For a driver who doesn't know the engine. */
export function typicalValues(engines: Engine[]) {
  if (!engines.length) return undefined;
  return {
    tank: median(engines.map((e) => e.tank)),
    average: median(engines.map((e) => e.average)),
  };
}

/** A photo to use, or one of another time that the driver may choose. Neither: draw the car. */
export type Picture = { use?: string; older?: { id: string; year: number } };

/** A photo from this many years away still looks like the driver's car. */
const NEAR_YEARS = 3;

export function pictureFor(name: string, year: number, engineLabel?: string): Picture {
  const photos = catalog.filter((car) => modelNames(car.name).includes(name));
  // The engine's own label may name the generation, such as the E90.
  const named = engineLabel ? autoPhoto(engineLabel, year) : undefined;
  if (named && photos.some((car) => car.id === named.id)) photos.unshift(named);
  const [nearest] = photos.sort((a, b) => Math.abs(a.year - year) - Math.abs(b.year - year));
  if (!nearest) return {};
  return Math.abs(nearest.year - year) <= NEAR_YEARS
    ? { use: nearest.id }
    : { older: { id: nearest.id, year: nearest.year } };
}

const SUVS = new RegExp(
  '\\b(?:rav4|cr-v|hr-v|vezel|qashqai|tucson|sportage|x-trail|juke|cx-\\d+|raize|yaris cross|' +
    'corolla cross|harrier|c-hr|land cruiser|fortuner|highlander|4runner|santa fe|kona|sorento|' +
    'niro|stonic|tiguan|touareg|t-roc|t-cross|duster|captur|3008|2008|puma|kuga|explorer|escape|' +
    'q[2-8]|x[1-7]|gl[abc]|wrangler|cherokee|range rover|defender|discovery|outlander|asx|' +
    'vitara|jimny|ignis|sx4|forester|crosstrek|zs|hs|xc\\d\\d|nx|rx|equinox|rogue|atto|song)\\b',
  'i',
);
const HATCHBACKS = new RegExp(
  '\\b(?:vitz|yaris|aqua|fit|jazz|demio|mazda 2|march|micra|note|swift|golf|polo|passo|a3|' +
    'a-class|1 series|clio|208|i10|i20|fiesta|focus|corsa|astra|ibiza|leon|c3|c4|sandero|aygo|' +
    'auris|alto|picanto|rio|ceed|colt|mirage|mira|hustler|wagon r|spacia|prius|insight|axela|' +
    'ct|cooper|308|beetle|fielder|sienta|freed|noah|voxy|alphard|serena)\\b',
  'i',
);

/** `body` is what the chosen engine's row says about the car's shape. */
export function bodyGuess(name: string, body = ''): BodyType {
  if (/sedan|saloon/i.test(body)) return 'sedan';
  if (/hatchback|variant|wagon|touring|estate|compact|avant|sportback/i.test(body))
    return 'hatchback';
  if (SUVS.test(name)) return 'suv';
  return HATCHBACKS.test(name) || /hatchback|sportback/i.test(name) ? 'hatchback' : 'sedan';
}
