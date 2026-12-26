import { type Text } from '../i18n';

/** Which makers offer a car's data, to show only the account fields that the garage can use. */
export type Api = 'bmw' | 'hyundai' | 'kia' | 'skoda' | 'smartcar' | 'volvo' | 'none';
export type Brand = { name: string; words: RegExp; api: Api; note?: Text };

const NONE = 'Bu marka için uygulamada henüz API yok. OBD-II adaptörünü deneyebilirsin.';

const without = (name: string, words: RegExp, note: Text = NONE): Brand => ({
  name,
  words,
  api: 'none',
  note,
});

/** Makers without a key for the owner that this app can use, but with petrol cars in Smartcar's list. */
const viaSmartcar = (name: string, words: RegExp): Brand => ({ name, words, api: 'smartcar' });

export const BRANDS: readonly Brand[] = [
  { name: 'BMW / MINI', words: /\b(bmw|mini cooper|mini countryman|mini one)\b/i, api: 'bmw' },
  { name: 'Hyundai', words: /\bhyundai\b/i, api: 'hyundai' },
  { name: 'Kia', words: /\bkia\b/i, api: 'kia' },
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
  viaSmartcar('Citroën', /\bcitro[eë]n\b/i),
  without('Daihatsu', /\bdaihatsu\b/i),
  viaSmartcar('Fiat', /\bfiat\b/i),
  viaSmartcar('Ford', /\bford\b/i),
  without('Honda', /\bhonda\b/i),
  viaSmartcar('Jeep', /\bjeep\b/i),
  viaSmartcar('Land Rover', /\b(land rover|range rover)\b/i),
  without('Lexus', /\blexus\b/i),
  viaSmartcar('Mazda', /\bmazda\b/i),
  without('Mitsubishi', /\bmitsubishi\b/i),
  without('Nissan', /\bnissan\b/i),
  viaSmartcar('Opel', /\b(opel|vauxhall)\b/i),
  viaSmartcar('Peugeot', /\bpeugeot\b/i),
  without('Porsche', /\bporsche\b/i),
  without('Ram', /^ram\b/i),
  viaSmartcar('Renault', /\brenault\b/i),
  without('Seat', /^seat\b/i),
  without('Subaru', /\bsubaru\b/i),
  without('Suzuki', /\bsuzuki\b/i),
  without('Tesla', /\btesla\b/i),
  without('Toyota', /\btoyota\b/i),
  without('Volkswagen', /\b(volkswagen|vw)\b/i),
];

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
