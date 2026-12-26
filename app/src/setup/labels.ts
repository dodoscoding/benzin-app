// Reads the fuel list's labels, such as "TOYOTA Toyota Yaris 5 Doors 1.3L 5MT FWD (85 HP)".
import { normalized } from '../garage/match';

const MAKES: Record<string, string> = {
  'MERCEDES BENZ': 'Mercedes-Benz',
  'ALFA ROMEO': 'Alfa Romeo',
  'LAND ROVER': 'Land Rover',
  'ASTON MARTIN': 'Aston Martin',
  'DS AUTOMOBILES': 'DS',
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
  const again = new RegExp(
    '^(?:' + make + '|' + make.split('-')[0] + '|Meredes-Benz|Hyindai)\\s+',
    'i',
  );
  while (again.test(rest)) rest = rest.replace(again, '');
  return { make, rest };
}

// Where the model's name and body end and the engine begins.
const ENGINE = /\s(?:\d\.\d{1,2}|\d+(?:AT|MT)\b|e?CVT\b|\d+ ?HP\b|\(\d+ ?HP\)|·)/i;

/** A label in its parts: the make, the model with its body, and the engine. */
export function readLabel(label: string) {
  const { make, rest } = makeOf(label);
  const at = rest.search(ENGINE);
  const head = (at < 0 ? rest : rest.slice(0, at))
    .replace(/\([^)]*\)/g, ' ')
    .replace(/(\d)-series/gi, '$1 Series')
    .replace(/-klasse\b/gi, '-Class')
    .replace(/\s+/g, ' ')
    .trim();
  return { make, head, engine: at < 0 ? '' : rest.slice(at).trim() };
}

export const words = (name: string) => normalized(name).split(' ').filter(Boolean);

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
