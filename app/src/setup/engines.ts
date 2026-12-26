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
  '\\b(?:tdi|sdi|tdci|tddi|dci|cdi|crdi|crd|cdti|dti|hdi|bluehdi|jtdm?|multijet|d-4d|d4-d|d-cat|' +
    'di-d|i-dtec|dtec|ddis|ttid|tid|xdi|diesel|skyactiv-d|bluetec|tdv[68]|sdv[68]|sd4|td[46]?|' +
    'cooper s?d|d[2-5])\\b|\\d\\.\\d+ ?l? ?d\\b|\\b(?:[sx]drive ?)?\\d\\d ?d\\b|\\b[a-z]?\\d{3} ?[xtc]?d\\b',
  'i',
);
const HYBRID = /hybrid|phev|\be-?hev\b|e-?cvt|e-power|\b\d{3}h\b|\b(?:prius|aqua)\b/i;
const AUTOMATIC = /\b\d*(?:AT|DSG|DCT)\b|CVT|tronic|DSG|otomatik|automatic/i;
const MANUAL = /\b\d*MT\b|manuel|manual/i;
/** A badge at the end of the model and body: "318d" or "C 180". */
const BADGE = /(?:\b[A-Z]{1,3} )?\b[a-z]?\d{2,3}[A-Za-z]{0,3}(?: [sx]Drive)?$/;

/** `body` is what follows the model's name in the label. */
export function readEngine({ label, tank, average }: Spec, body: string): Engine {
  const { head, engine } = readLabel(label);
  const text = head + ' ' + engine;
  const litres = engine.match(/^(\d\.\d{1,2})/)?.[1] ?? null;
  const badge = litres ? undefined : body.match(BADGE)?.[0];
  const hp = engine.match(/(\d+) ?hp\b/i)?.[1];
  return {
    label,
    title: litres ? litres + ' L' : (badge?.replace(/ [sx]Drive$/, '') ?? 'Motor'),
    litres,
    fuel: HYBRID.test(text) ? 'hybrid' : DIESEL.test(text) ? 'diesel' : 'petrol',
    gearbox: AUTOMATIC.test(engine) ? 'automatic' : MANUAL.test(engine) ? 'manual' : null,
    hp: hp ? Number(hp) : null,
    tank,
    average,
    body: (badge ? body.slice(0, -badge.length) : body)
      .replace(/\b\d[- ]?doors?\b|\b(?:i{1,3}|iv|vi{0,3}|ix|us)\b|[()/]|(?<=\s|^)-(?=\s|$)/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
  };
}
