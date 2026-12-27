// What setup knows about a car: the models to search, their years, engines and pictures.
import type { BodyType } from '../db/rules';
import { autoPhoto, isOtherCar } from '../garage/autoPhoto';
import { localOrder } from '../garage/browse';
import catalog from '../garage/catalog.json';
import { indexLabel, normalized, vehicleQuery } from '../garage/match';
import popular from '../garage/popular.json';
import listedModels from './listedModels.json';
import { allSpecs, findSpecs, queryFor, type Spec } from '../screens/specs';
import { unusualValues } from '../db/rules';
import { readEngine, type Engine } from './engines';
import { alternatives, modelName, nameKey, readLabel, startsWith, words } from './labels';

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

/** Models whose rows stand under other names. */
const ROWS_OF: Record<string, string[]> = {
  'Mini Cooper': ['Mini Hatch Cooper', 'Mini Hatch 5 Doors Cooper', 'Mini Cooper'],
  'Renault Symbol': ['Renault Symbol', 'Renault Clio Symbol', 'Renault Clio Thalia'],
  'DS 3': ['DS 3', 'Citroen DS 3'],
  'DS 4': ['DS 4', 'Citroen DS4'],
  'DS 5': ['DS 5', 'Citroen DS5'],
};

/** Second names, which only the search needs: each finds the model. */
const OTHER_NAMES: Record<string, string[]> = {
  'Chevrolet Aveo': ['Kalos'],
  'Chevrolet Nubira': ['Lacetti'],
  'Daewoo Tacuma': ['Rezzo'],
  'Fiat Albea': ['Siena'],
  'Fiat Tipo': ['Egea'],
  'Honda FR-V': ['Edix'],
  'Hyundai Atos Prime': ['Atos Spirit'],
  'Hyundai Coupe': ['Tiburon'],
  'Hyundai Grandeur': ['Azera'],
  'Hyundai Tucson': ['ix35'],
  'Hyundai i800': ['H-1'],
  'Hyundai ix55': ['Veracruz'],
  'Infiniti I30': ['I35'],
  'Kia Carnival': ['Sedona'],
  'Kia Cerato': ['Spectra'],
  'Kia K7': ['Cadenza'],
  'Kia K9': ['K900'],
  'Kia Opirus': ['Amanti'],
  'Kia Optima': ['Magentis'],
  'Mazda 5': ['Premacy'],
  'Mazda 6': ['Atenza'],
  'Mazda MX-5': ['Miata'],
  'Mitsubishi ASX': ['RVR'],
  'Mitsubishi Outlander': ['Airtrek'],
  'Proton Waja': ['Impian'],
  'Renault Symbol': ['Thalia'],
  'Suzuki Aerio': ['Liana'],
};

/** The other name of a car that uses its fuel data, if it has one. */
export const sameCar = (name: string): string | undefined => SAME_CAR[name];

/** The app only estimates fuel. */
const ELECTRIC =
  /^(?:tesla .*|nissan leaf|hyundai ioniq 5|kia ev6|volkswagen id\.\d|byd (?:atto 3|seal|dolphin|seagull)|(?:porsche )?taycan.*)$/i;

/** A catalog name without its body and trim, and both names of a car that has two. */
function modelNames(catalogName: string): string[] {
  const name = catalogName
    .replace(/ \([^)]*\)/g, '')
    .replace(/ (?:Sedan|Sportback|Si|ST|RS|KL)$/, '')
    .replace(/^BMW 118i Hatchback$/, 'BMW 1 Series');
  const pair = name.match(/^(.+) (\S+) \/ (\S+)$/);
  return pair ? [`${pair[1]} ${pair[2]}`, `${pair[1]} ${pair[3]}`] : [name];
}

/**
 * Where a word of the name may begin, each with all that follows it: "Corolla Cross" is found by
 * "corollacross", and "CR-V" by "crv". Words also begin at a capital, as in "CrossGolf", and where
 * letters and numbers meet, as in "RAV4".
 */
function startsOf(name: string): string[] {
  const parts =
    normalized(name.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/['’]/g, '')).match(
      /[a-z]+|\d+/g,
    ) ?? [];
  return parts.map((_, i) => parts.slice(i).join(''));
}

/** `common` are the models of the catalog and the popular list, which come first. */
type Known = CarModel & {
  words: string[];
  starts: string[][];
  series?: string;
  common?: boolean;
};
let known: Known[] | undefined;

function addModel(models: Map<string, Known>, name: string) {
  const key = nameKey(name);
  if (models.has(key) || ELECTRIC.test(name)) return;
  const same = SAME_CAR[name];
  const also = (OTHER_NAMES[name] ?? []).map((other) => name.split(' ')[0] + ' ' + other);
  const starts = [name, ...(same ? [same] : []), ...also].map(startsOf);
  models.set(key, { name, same, words: words(name), starts, series: indexLabel(name).series });
}

function commonModels() {
  const models = new Map<string, Known>();
  for (const car of catalog) for (const name of modelNames(car.name)) addModel(models, name);
  for (const { make, model } of popular) addModel(models, `${make} ${model}`);
  for (const model of models.values()) model.common = true;
  return models;
}

function buildModels(): Known[] {
  const models = commonModels();
  for (const name of listedModels) addModel(models, name);
  return [...models.values()];
}

/**
 * The models that only the fuel list knows. Reading them out of all its rows holds up the phone for
 * half a second, so `npm run listed-models -w app` keeps them in listedModels.json.
 */
export function readListedModels(): string[] {
  const models = commonModels();
  const listed = [...models.values()];
  // By their first word, as every row is compared with them.
  const byMake = new Map<string, Known[]>();
  for (const model of listed)
    byMake.set(model.words[0], [...(byMake.get(model.words[0]) ?? []), model]);
  const derived = new Map<string, { name: string; words: string[] }>();
  for (const { label } of allSpecs()) {
    const { make, head } = readLabel(label);
    if (!head) continue;
    const full = alternatives(`${make} ${head}`).map(words);
    const covered = full.some(
      (own) =>
        byMake.get(own[0])?.some((m) => startsWith(own, m.words)) && !isOtherCar(own.join(' ')),
    );
    if (covered) continue;
    const name = modelName(make, alternatives(head)[0]);
    if (name) derived.set(nameKey(name), { name, words: words(name) });
  }
  const names = [...derived.values()];
  for (const { name, words: own } of names) {
    // "Logan MCV" is a Logan, but "C4 Picasso" is no C4.
    const longer = names.some((m) => m.words.length < own.length && startsWith(own, m.words));
    if (!longer || isOtherCar(name)) addModel(models, name);
  }
  return [...models.values()].slice(listed.length).map(({ name }) => name);
}

export const allModels = () => (known ??= buildModels());

const rank = (name: string) =>
  localOrder.includes(name) ? localOrder.indexOf(name) : localOrder.length;

/** A badge that stands for a model: "c200" is a C-Class, and "320i" a 3 Series. */
function byBadge(query: string) {
  const bmw = /\bbmw\b/.test(query);
  return query
    .replace(/\b([abcegs]) ?\d{3}[a-z]*\b/g, '$1class')
    .replace(bmw ? /\b([1-8])\d\d[a-z]{0,2}\b/g : /\b([1-8])\d\d[di]\b/g, (_, series) =>
      bmw ? `${series} series` : `bmw ${series} series`,
    );
}

/** The models that have every word of the query. */
function search(query: string): Known[] {
  const q = vehicleQuery(query);
  if (!q.searchable) return [];
  return allModels().filter((m) =>
    m.starts.some((starts) =>
      q.matches({
        // `matches` only asks whether a word is in the key: here, whether a word begins with it.
        key: { includes: (word: string) => starts.some((s) => s.startsWith(word)) } as string,
        series: m.series,
      }),
    ),
  );
}

/** The models that have every one of the words, also read as a badge. */
function matching(typed: string[]): Known[] {
  const text = typed.join(' ');
  return [...new Set([...search(text), ...search(byBadge(text))])];
}

/** The order in which models are offered. */
const byPlace = (a: Known, b: Known) =>
  rank(a.name) - rank(b.name) ||
  Number(!a.common) - Number(!b.common) ||
  a.name.localeCompare(b.name);

let vocabulary: string[] | undefined;

/** Every word of the models' names, which a misspelled word may stand for. */
const allWords = () =>
  (vocabulary ??= [
    ...new Set(
      allModels().flatMap((m) =>
        m.starts.flatMap((starts) =>
          // Each start is a word and all that follows it.
          starts
            .map((start, i) => start.slice(0, start.length - (starts[i + 1]?.length ?? 0)))
            .filter((word) => /^[a-z]{3,}$/.test(word)),
        ),
      ),
    ),
  ]);

/** Words that the search passes over. */
const SKIPPED = ['model', 'modeli'];

/**
 * Words that are no misspelled model, though one is a letter or two away: of fuel, gearbox and body,
 * and of makes and models that the list doesn't have.
 */
const NEVER_CORRECTED = new Set(
  (
    'benzin benzinli dizel diesel petrol hibrit hybrid elektrik elektrikli electric ' +
    'otomatik automatic manuel manual sedan hatchback estate wagon coupe cabrio kabrio pickup ' +
    'arrizo austral carry dogan emgrand feroza jaecoo jolion maruti persona porter pride samurai ' +
    'scania seres starex taliant taycan toros trafic wira yamaha'
  ).split(' '),
);

/** A word worth correcting: long enough, without digits, and no model has a word that begins so. */
const unknown = (word: string) =>
  /^[a-z]{4,}$/.test(word) &&
  !SKIPPED.includes(word) &&
  !NEVER_CORRECTED.has(word) &&
  !allModels().some((m) => m.starts.some((starts) => starts.some((s) => s.startsWith(word))));

/** How many letters are typed wrong, left out or added, or neighbours swapped. */
function distance(a: string, b: string): number {
  let before: number[] = [];
  let last = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + Number(a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    before = last;
    last = row;
  }
  return last[b.length];
}

/**
 * The closest model word to typed[at] that, after the words before it, still finds a model. Of
 * equally close ones, the one that more of the words after it agree with, then the one whose model
 * is offered first.
 */
function correction(typed: string[], at: number): string | undefined {
  const word = typed[at];
  let closest = word.length <= 5 ? 1 : 2;
  let near: string[] = [];
  for (const other of allWords()) {
    if (Math.abs(other.length - word.length) > closest) continue;
    const off = distance(word, other);
    if (off > closest) continue;
    if (off < closest) near = [];
    closest = off;
    near.push(other);
  }
  return near
    .flatMap((other) => {
      const corrected = [...typed];
      corrected[at] = other;
      for (let length = typed.length; length > at; length--) {
        const [first] = matching(corrected.slice(0, length)).sort(byPlace);
        if (first) return [{ other, length, first }];
      }
      return [];
    })
    .sort((a, b) => b.length - a.length || byPlace(a.first, b.first))[0]?.other;
}

/**
 * The models, and how they were found: by all the words, by a corrected one, or without the last.
 * `words` are the ones left out.
 */
export type Search = { models: CarModel[] } & (
  | { how: 'exact' }
  | { how: 'corrected'; corrected: string; words?: string }
  | { how: 'ignored'; words: string }
);

const notYear = (word: string) => !!word && !/^(?:19|20)\d\d$/.test(word);

export function searchModels(query: string): Search {
  const typed = normalized(query)
    .replace(/\b([abcegsv])[ -]?(?:serisi|sinifi|class|klasse)\b/g, '$1class')
    .split(/\s+/)
    .filter(notYear);
  const none: Search = { models: [], how: 'exact' };
  if (ELECTRIC.test(typed.join(' '))) return none;
  // The words as the driver wrote them, unless two of them were read as one.
  const written = query.split(/\s+/).filter(notYear);
  const shown = written.length === typed.length ? written : [...typed];
  let corrected = false;
  if (!matching(typed).length) {
    for (const [i, word] of typed.entries()) {
      if (!unknown(word)) continue;
      const other = correction(typed, i);
      if (!other) break;
      typed[i] = other;
      const capital = shown[i][0] !== shown[i][0].toLowerCase();
      shown[i] = capital ? other[0].toUpperCase() + other.slice(1) : other;
      corrected = true;
    }
    if (ELECTRIC.test(typed.join(' '))) return none;
  }
  let found: Known[] = [];
  let length = typed.length;
  // What the list doesn't know, such as a trim or an engine, stands at the end.
  for (; length > 0; length--) {
    found = matching(typed.slice(0, length));
    if (found.length) break;
  }
  if (!found.length) return none;
  const models = found.sort(byPlace).map(({ name, same }) => (same ? { name, same } : { name }));
  const words = length < typed.length ? shown.slice(length).join(' ') : undefined;
  if (corrected)
    return {
      models,
      how: 'corrected',
      corrected: shown.slice(0, length).join(' '),
      ...(words && { words }),
    };
  return words ? { models, how: 'ignored', words } : { models, how: 'exact' };
}

export const findModels = (query: string): CarModel[] => searchModels(query).models;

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
  const rows = new Map<Spec, string>();
  for (const data of ROWS_OF[name] ?? [SAME_CAR[name] ?? name]) {
    const model = words(data);
    const longer = allModels().filter(
      (m) => m.words.length > model.length && startsWith(m.words, model),
    );
    for (const spec of findSpecs([data.split(' ')[0], year].filter(Boolean).join(' '))) {
      const { make, head } = readLabel(spec.label);
      if (isOtherCar(`${make} ${head}`) && !isOtherCar(data)) continue;
      const full = alternatives(`${make} ${head}`).find((alternative) => {
        const own = words(alternative);
        return startsWith(own, model) && !longer.some((m) => startsWith(own, m.words));
      });
      // The body keeps the row's own capitals: "Variant".
      if (full) rows.set(spec, full.split(' ').slice(model.length).join(' '));
    }
  }
  return [...rows].map(([spec, body]) => ({ spec, body }));
}

/** The engines of a model in a year, those of the plain model first. */
export function enginesOf(name: string, year: number): Engine[] {
  const shown = new Map<string, Engine>();
  for (const { spec, body } of rowsOf(name, year)) {
    const { tank: tankLitres, average: averageConsumption } = spec;
    // The list has a few typing mistakes and plug-in hybrids.
    if (unusualValues({ tankLitres, averageConsumption }).length) continue;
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
export const NEAR_YEARS = 3;

/** A photo; `from` and `to` are the years its generation was sold, where that has been looked up. */
type Photo = { id: string; name: string; year: number; from?: number; to?: number };

/** Whether the car looked like this that year, as far as its generation has been looked up. */
const sameGeneration = ({ from, to }: Photo, year: number) =>
  !!from && !!to && from <= year && year <= to;

const photosOf = (name: string): Photo[] =>
  catalog.filter((car) => modelNames(car.name).includes(name));

/** The newest photo of a model, for as long as its year isn't known. */
export const anyPicture = (name: string) => photosOf(name).sort((a, b) => b.year - a.year)[0]?.id;

export function pictureFor(name: string, year: number, engineLabel?: string): Picture {
  const photos = photosOf(name);
  // The engine's own label may name the generation, such as the E90.
  const named = engineLabel ? autoPhoto(engineLabel, year) : undefined;
  if (named && photos.some((car) => car.id === named.id)) photos.unshift(named);
  const [nearest] = photos.sort(
    (a, b) =>
      Number(sameGeneration(b, year)) - Number(sameGeneration(a, year)) ||
      Math.abs(a.year - year) - Math.abs(b.year - year),
  );
  if (!nearest) return {};
  return sameGeneration(nearest, year) || Math.abs(nearest.year - year) <= NEAR_YEARS
    ? { use: nearest.id }
    : { older: { id: nearest.id, year: nearest.year } };
}

const SUVS = new RegExp(
  '\\b(?:rav4|cr-v|hr-v|vezel|qashqai|tucson|sportage|x-trail|juke|cx-\\d+|raize|yaris cross|' +
    'corolla cross|harrier|c-hr|land cruiser|fortuner|highlander|4runner|santa fe|kona|sorento|' +
    'niro|stonic|tiguan|touareg|t-roc|t-cross|duster|captur|3008|2008|puma|kuga|explorer|escape|' +
    'q[2-8]|x[1-7]|gl[abc]|wrangler|cherokee|range rover|defender|discovery|outlander|asx|' +
    'vitara|jimny|ignis|sx4|forester|crosstrek|zs|hs|xc\\d\\d|nx|rx|equinox|rogue|atto|song|' +
    'pajero|freelander|renegade|compass|xv|captiva|patrol|5008|500x|countryman|' +
    // Vans and pickups, for which there is no drawing of their own.
    'hilux|l200|navara|transit|caddy)\\b',
  'i',
);
const HATCHBACKS = new RegExp(
  '\\b(?:vitz|yaris|aqua|fit|jazz|demio|mazda 2|march|micra|note|swift|golf|polo|passo|a3|' +
    'a-class|1 series|clio|208|i10|i20|fiesta|focus|corsa|astra|ibiza|leon|c3|c4|sandero|aygo|' +
    'auris|alto|picanto|rio|ceed|colt|mirage|mira|hustler|wagon r|spacia|prius|insight|axela|' +
    'ct|cooper|308|beetle|fielder|sienta|freed|noah|voxy|alphard|serena|206|207|307|fiat 500|' +
    'punto|getz|fabia|smart|mini)\\b|\\bup!',
  'i',
);

/** `body` and `label` are of the chosen engine's row, which may say what shape the car has. */
export function bodyGuess(name: string, body = '', label = ''): BodyType {
  if (/sedan|saloon/i.test(body)) return 'sedan';
  if (/hatchback|variant|wagon|touring|estate|compact|avant|sportback/i.test(body))
    return 'hatchback';
  if (SUVS.test(name)) return 'suv';
  const doors = /\b(?:[35]|three|five)[- ]?doors?\b/i.test(label);
  return doors || HATCHBACKS.test(name) || /hatchback|sportback/i.test(name)
    ? 'hatchback'
    : 'sedan';
}
