import { type Text } from '../i18n';

/** Which makers offer a car's data, to show only the account fields that the garage can use. */
export type Api =
  'bmw' | 'ford' | 'genesis' | 'hyundai' | 'jlr' | 'kia' | 'skoda' | 'volvo' | 'none';
export type Brand = { name: string; words: RegExp; api: Api; note?: Text };

const NONE = 'Bu marka için uygulamada henüz API yok. OBD-II adaptörünü deneyebilirsin.';

const without = (name: string, words: RegExp, note: Text = NONE): Brand => ({
  name,
  words,
  api: 'none',
  note,
});

export const BRANDS: readonly Brand[] = [
  // Before BMW, because MINIs are listed as "MINI BMW" too.
  { name: 'MINI', words: /^(bmw )?mini\b(?!\s*van)|\bmini (cooper|countryman|one)\b/i, api: 'bmw' },
  { name: 'BMW', words: /\bbmw\b/i, api: 'bmw' },
  { name: 'Ford', words: /\bford\b/i, api: 'ford' },
  { name: 'Genesis', words: /\bgenesis\b/i, api: 'genesis' },
  { name: 'Hyundai', words: /\bhyundai\b/i, api: 'hyundai' },
  { name: 'Jaguar', words: /\bjaguar\b/i, api: 'jlr' },
  { name: 'Kia', words: /\bkia\b/i, api: 'kia' },
  { name: 'Land Rover', words: /\b(land rover|range rover)\b/i, api: 'jlr' },
  { name: 'Škoda', words: /(^|\s)[sš]koda\b/i, api: 'skoda' },
  { name: 'Volvo', words: /\bvolvo\b/i, api: 'volvo' },
  without(
    'Mercedes-Benz',
    /\b(mercedes|amg)\b/i,
    'Mercedes verisini yalnızca şirketlere satıyor. OBD-II adaptörünü deneyebilirsin.',
  ),
  without('Audi', /\baudi\b/i),
  without('BYD', /\bbyd\b/i),
  without('Chevrolet', /\bchevrolet\b/i),
  without('Citroën', /\bcitro[eë]n\b/i),
  without('Daihatsu', /\bdaihatsu\b/i),
  without('Fiat', /\bfiat\b/i),
  without('Honda', /\bhonda\b/i),
  without('Jeep', /\bjeep\b/i),
  without('Lexus', /\blexus\b/i),
  without('Mazda', /\bmazda\b/i),
  without('Mitsubishi', /\bmitsubishi\b/i),
  without('Nissan', /\bnissan\b/i),
  without('Opel', /\b(opel|vauxhall)\b/i),
  without('Peugeot', /\bpeugeot\b/i),
  without('Porsche', /\bporsche\b/i),
  without('Ram', /^ram\b/i),
  without('Renault', /\brenault\b/i),
  without('Seat', /^seat\b/i),
  without('Subaru', /\bsubaru\b/i),
  without('Suzuki', /\bsuzuki\b/i),
  without('Tesla', /\btesla\b/i),
  without('Toyota', /\btoyota\b/i),
  without('Volkswagen', /\b(volkswagen|vw)\b/i),
];

/**
 * Whether owners can link this maker's account on their car's page. Not Volvo yet: its developer
 * site turned new accounts away, and the login ends on a page whose address has to be copied.
 */
export const linkable = ({ api }: Brand) => api !== 'none' && api !== 'volvo';

/**
 * The brand in the first of these names that has one: the garage picture's before the car's own,
 * which may be a nickname.
 */
export function brandOf(...names: string[]): Brand | undefined {
  for (const name of names) {
    const brand = BRANDS.find((b) => b.words.test(name.trim()));
    if (brand) return brand;
  }
}
