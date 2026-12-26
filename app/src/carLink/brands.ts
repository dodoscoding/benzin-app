/** Which makers offer a car's data, to show only the account fields that the garage can use. */
export type Api = 'bmw' | 'hyundai' | 'kia' | 'volvo' | 'none';
export type Brand = { name: string; words: RegExp; api: Api; note?: string };

const NONE = 'Bu marka için uygulamada henüz API yok. OBD-II adaptörünü deneyebilirsin.';

const without = (name: string, words: RegExp, note = NONE): Brand => ({
  name,
  words,
  api: 'none',
  note,
});

export const BRANDS: readonly Brand[] = [
  { name: 'BMW / MINI', words: /\b(bmw|mini cooper|mini countryman|mini one)\b/i, api: 'bmw' },
  { name: 'Hyundai', words: /\bhyundai\b/i, api: 'hyundai' },
  { name: 'Kia', words: /\bkia\b/i, api: 'kia' },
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
  without(
    'Ford',
    /\bford\b/i,
    'Ford, araç sahibine kendi anahtarını veriyor (FordConnect). Uygulamaya henüz bağlanmadı.',
  ),
  without('Honda', /\bhonda\b/i),
  without('Jeep', /\bjeep\b/i),
  without('Land Rover', /\b(land rover|range rover)\b/i),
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
  without(
    'Škoda',
    /(^|\s)[sš]koda\b/i,
    'Škoda, MyŠkoda uygulamasından kişisel API anahtarı veriyor. Uygulamaya henüz bağlanmadı.',
  ),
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
