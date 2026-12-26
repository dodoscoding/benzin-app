// An engine as setup shows it, read from the fuel list's row.
import type { Spec } from '../screens/specs';
import { readLabel } from './labels';

export type Engine = {
  /** The row's own label. */
  label: string;
  /** "1.3 L", or the badge of a row that names no displacement, such as "318d". */
  title: string;
  litres: string | null;
  fuel: 'petrol' | 'diesel' | 'hybrid';
  gearbox: 'manual' | 'automatic' | null;
  hp: number | null;
  tank: number;
  average: number;
  /** What the model's name is followed by, such as "Variant". Empty for the plain model. */
  body: string;
};

const DIESEL = new RegExp(
  [
    // Names of diesel engines.
    '\\b(?:(?:bi|e|blue)?tdi|tdie|gtd|sdi|tdci|tddi|tds|dci|bluedci|cdi|cdri|crdi|crd|crtd|cdti|' +
      'dti|citd|i?-?ctdi|e-?hdi|hdif?|bluehdi|jtdm?|multijet|d-?4d|d4-d|d-cat|di-?d|mi-d|i-dtec|' +
      'i-cdti?|dtec|ddis|ditd|ttid|tids?|xdi|vcdi|dsl|duratorq|adblue|skyactive?-d|bluetec|' +
      'tdv[68]|sdv[68]|sd4|td[456]?|ed4|dt4|cooper s?d|d[2-5])\\b',
    'diesel',
    // A displacement followed by D: "2.0L D", "3.0L SD", "1.9Td", "2.1L dT".
    '\\d\\.\\d+ ?l? ?(?:d|sd|td|dt|tds)\\b',
    '\\d\\.\\dl (?:cd|di(?! turbo-jet))\\b|mt cd\\b',
    // Badges: "sDrive18d", "M50d", "318d", "325tds", "730Ld".
    '\\b(?:[sx]drive ?)?\\d\\d ?d\\b|m\\d\\d\\d?d\\b|\\b[a-z]?\\d{3} ?(?:[xtcl]?d|tds)\\b',
  ].join('|'),
  'i',
);
/** "D180" is a diesel of these two, and a pickup of Dodge. */
const D_AND_POWER = /^(?:Jaguar|Land Rover)$/;
const HYBRID = /hybrid|phev|\be-?hev\b|e-?cvt|e-power|\b\d{3}h\b|\b(?:prius|aqua)\b/i;
const AUTOMATIC = /\b\d*(?:AT|DSG|DCT)\b|CVT|tronic|DSG|otomatik|automatic/i;
const MANUAL = /\b\d*MT\b|manuel|manual/i;
/** A badge at the end of the model and body: "318d" or "C 180". */
const BADGE = /(?:\b[A-Z]{1,3} )?\b[a-z]?\d{2,3}[A-Za-z]{0,3}(?: [sx]Drive)?$/;
/** A Mercedes badge, with trims after it: "200 CDI" or "180 Kompressor". */
const MERCEDES_BADGE =
  /(?:\b[A-Z]{1,3} ?|\b)(\d{2,3}(?:[a-z]{1,2}\b)?(?: V\d{1,2})?(?: (?:CDI|CDi|CGI|BlueTEC|BlueTec|BluTEC|Kompressor|Turbodiesel|Turbo|Diesel|NGD|SD|SEL|SEC|Dc|K|S|d|b)\b)?)(?!\d)/;

/** `body` is what follows the model's name in the label. */
export function readEngine({ label, tank, average }: Spec, body: string): Engine {
  const { make, head, engine } = readLabel(label);
  const text = head + ' ' + engine;
  const litres = engine.match(/^(\d\.\d{1,2})/)?.[1] ?? null;
  const mercedes =
    !litres && make.startsWith('Mercedes') ? body.match(MERCEDES_BADGE) : undefined;
  const badge = mercedes?.[0] ?? (litres ? undefined : body.match(BADGE)?.[0]);
  const hp = engine.match(/(\d+) ?hp\b/i)?.[1];
  return {
    label,
    title: litres
      ? litres + ' L'
      : (mercedes?.[1] ?? badge?.replace(/ [sx]Drive$/, '') ?? 'Motor'),
    litres,
    fuel: HYBRID.test(text)
      ? 'hybrid'
      : DIESEL.test(text) || (D_AND_POWER.test(make) && /\bD\d{3}\b/.test(text))
        ? 'diesel'
        : 'petrol',
    gearbox: AUTOMATIC.test(engine) ? 'automatic' : MANUAL.test(engine) ? 'manual' : null,
    hp: hp ? Number(hp) : null,
    tank,
    average,
    body: (badge ? body.replace(badge, ' ') : body)
      .replace(/\b\d[- ]?doors?\b|\b(?:i{1,3}|iv|vi{0,3}|ix|us)\b|[()/]|(?<=\s|^)-(?=\s|$)/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
  };
}
