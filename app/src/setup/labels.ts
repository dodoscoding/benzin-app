// Reads the fuel list's labels, such as "TOYOTA Toyota Yaris 5 Doors 1.3L 5MT FWD (85 HP)".
import { normalized } from '../garage/match';

const MAKES: Record<string, string> = {
  'MERCEDES BENZ': 'Mercedes-Benz',
  'ALFA ROMEO': 'Alfa Romeo',
  'LAND ROVER': 'Land Rover',
  'ASTON MARTIN': 'Aston Martin',
  'DS AUTOMOBILES': 'DS',
  'RAM TRUCKS': 'RAM',
  'TATA MOTORS': 'Tata',
  'ROLLS-ROYCE': 'Rolls-Royce',
  MCLAREN: 'McLaren',
};
/** What some rows write before the model's name, beside the make itself. */
const ALSO_BEFORE: Record<string, string> = {
  Bugatti: 'Bugati',
  DS: 'Citroen',
  Hyundai: 'Hyindai',
  'Mercedes-AMG': 'Mercedes-Benz',
  'Mercedes-Benz': 'Meredes-Benz',
  Vauxhall: 'Opel',
};
const UPPERCASE = ['AC', 'BMW', 'BYD', 'DS', 'GMC', 'KTM', 'MG', 'RAM', 'SEAT', 'TVR'];

function makeOf(label: string): { make: string; rest: string } {
  const long = Object.keys(MAKES).find((m) => label.toUpperCase().startsWith(m + ' '));
  const first = long ?? label.split(' ')[0];
  const upper = first.toUpperCase();
  const make =
    MAKES[upper] ??
    (UPPERCASE.includes(upper) || first !== upper
      ? first
      : first[0] + first.slice(1).toLowerCase());
  let rest = label.slice(first.length).trim();
  // Many rows name the make twice, a few of them misspelled.
  const names = [make, make.split('-')[0], ALSO_BEFORE[make]].filter(Boolean).join('|');
  const again = new RegExp('^(?:' + names + ')\\s+', 'i');
  while (again.test(rest)) rest = rest.replace(again, '');
  // "DS3" is the DS 3.
  if (make === 'DS') rest = rest.replace(/^DS(?=\d)/, '');
  return { make, rest };
}

/** Typing mistakes and other ways of writing a model, put right for its name and its rows. */
const SPELLINGS: [RegExp, string][] = [
  [/(\d)-series/gi, '$1 Series'],
  [/-klasse\b/gi, '-Class'],
  [/^([A-Z]{1,3}) Class(?: \1\b)?/, '$1-Class'],
  [/^(CL|CLS|GLK|SL|SLC)-Class\b/, '$1'],
  [/^CLS63\b/, 'CLS 63'],
  [/\bAtlass\b/, 'Atlas'],
  [/\bTurneo\b/, 'Tourneo'],
  [/^Tepee (\w+)/, '$1 Tepee'],
  [/^F55 Hatch\b/, 'Hatch'],
];

// Where the model's name and body end and the engine begins.
const ENGINE = /\s(?:\d\.\d{1,2}|\d+(?:AT|MT)\b|e?CVT\b|\d+ ?HP\b|\(\d+ ?HP\)|·)/i;

/** A label in its parts: the make, the model with its body, and the engine. */
export function readLabel(label: string) {
  const { make, rest } = makeOf(label);
  const at = rest.search(ENGINE);
  const plain = (at < 0 ? rest : rest.slice(0, at)).replace(/\([^)]*\)/g, ' ');
  const head = SPELLINGS.reduce((text, [from, to]) => text.replace(from, to), plain)
    .replace(/\s+/g, ' ')
    .trim();
  return { make, head, engine: at < 0 ? '' : rest.slice(at).trim() };
}

/** The words a name is compared by. "cee'd" is the Ceed, and "206+" is no 206. */
export const words = (name: string) =>
  normalized(name)
    .replace(/['’]/g, '')
    .split(/[\s_]+/)
    .filter(Boolean);

/** Two names with the same key are of one model: "CR-V" and "CRV". */
export const nameKey = (name: string) => words(name).join('').replace(/[^a-z0-9+]/g, '');

/** A car sold under two names stands as "Jazz/Fit": its label counts for either. */
export function alternatives(head: string): string[] {
  const pair = head.match(/(\S+?)\s*\/\s*(\S+)/);
  return pair ? [head.replace(pair[0], pair[1]), head.replace(pair[0], pair[2])] : [head];
}

export const startsWith = (label: string[], model: string[]) =>
  model.every((word, i) => label[i] === word);

/** Words that no model's name goes on with: bodies, generations and trims. */
const AFTER_NAME = new RegExp(
  '^(?:sedan|saloon|hatchback|wagon|estate|coupe|cabrio|cabriolet|convertible|roadster|variant|' +
    'avant|touring|tourer|sportback|liftback|combi|kombi|break|sw|gran|lci|facelift|' +
    'i{1,3}|iv|vi{0,3}|ix|mk\\d*|v6|v8|v10|v12|awd|fwd|rwd|4x4|4wd|2wd|' +
    'gti|gtd|gte|rs|st|opc|vxr|mps|trd|amg|hybrid|phev|mhev|edition|[msx]?drive.*|\\d\\d[di]|m\\d\\d[di]?|' +
    '\\d-?doors?|[a-z]\\d{3}|/|-)$',
);

/** The model's name alone, for a car that only the fuel list knows. */
export function plainName(head: string) {
  const parts = head.split(' ');
  let end = 1;
  while (end < parts.length && end < 3) {
    const word = normalized(parts[end]);
    const doors = /^\d$/.test(word) && /^doors?/i.test(parts[end + 1] ?? '');
    if (doors || AFTER_NAME.test(word) || /^\d{3}[a-z]*$/.test(word)) break;
    end++;
  }
  return parts.slice(0, end).join(' ');
}

/** What the fuel list puts into a model's name that is no part of it. */
const NOT_THE_NAME: [RegExp, string][] = [
  [/^(Audi Q8) \d\d .*/, '$1'],
  [/^(Lexus LBX|Mazda MX-30|Maserati GranCabrio|Maserati Grecale|Lamborghini Aventador) .*/, '$1'],
  [/^(Chevrolet Corvette|Chevrolet Monte Carlo|Holden Rodeo) .*/, '$1'],
  [/^(.+?)(?: XD)? (?:Crew|Double|Extended|Regular|Quad|King|Single)(?: Cab)?$/, '$1'],
  [/^(Mini (?!Cooper\b)\S+) (?:John|Cooper|One)\b.*/, '$1'],
  [/^((?:Aston Martin|Bentley) .+) Volante$/, '$1'],
  [/^(Mercedes-AMG CLA 45) Shooting$/, '$1'],
  [/^(Mercedes-Benz T-Class) T$/, '$1'],
  [/^(Jeep Liberty) KK$/, '$1'],
  [/^(Saab 9000) C[DS]$/, '$1'],
  [/^(Nissan GT-R) Nismo$/, '$1'],
  [/^(Bugatti Chiron) Pur\b.*/, '$1'],
  [/^(Suzuki Escudo) Vitara$/, '$1'],
  [/^(Mazda B Series) Dual$/, '$1'],
  [/^(Porsche 911 Targa) 4S?$/, '$1'],
  [/^Porsche GT3$/, 'Porsche 911 GT3'],
  [/^(BMW X6)M$/, '$1'],
  [/ EDGE$/, ' Edge'],
  [/ RIFTER$/, ' Rifter'],
];

/** The name of a model that only the fuel list knows, or none for a row that names no model. */
export function modelName(make: string, head: string) {
  const name = plainName(head);
  // "Peugeot SW" is a body without its model, and one row's model is a page's title.
  if (!name || name === 'SW' || name.startsWith('2019 Photos')) return undefined;
  return NOT_THE_NAME.reduce((text, [from, to]) => text.replace(from, to), `${make} ${name}`);
}
