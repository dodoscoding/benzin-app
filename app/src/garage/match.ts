export function normalized(text: string) {
  const lower = text.toLowerCase();
  // Nearly every name in the long lists is plain, and the rest is slow on the phone.
  if (!/[^\0-\x7f]/.test(lower)) return lower;
  return lower
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i');
}
export function indexLabel(label: string) {
  const words = normalized(label)
    .replace(/^bmw\s+bmw\s+/, 'bmw ')
    .replace(/(\d)-series/g, '$1 series');
  const series =
    words.match(/^bmw\s+([1-8])\s*series\b/)?.[1] ?? words.match(/^bmw\s+([1-8])\d\d[di]\b/)?.[1];
  const key = words.replace(/[^a-z0-9]/g, '');
  return { key, series };
}
/**
 * How long a model without an end year counts as sold. The lists leave the year out for cars still
 * on sale, but also for old ones where it isn't known. Of those with one, 96% were sold this long at
 * most.
 */
const OPEN_END_YEARS = 8;
export const soldIn = (year: number, { from, to }: { from: number; to: number }) =>
  from > 0 && from <= year && year <= (to || from + OPEN_END_YEARS);

/**
 * Whether a word of a search is a year, given the one before it. "Peugeot 2008" is a model. So is the
 * BMW 2002, but nobody searches for a car that old.
 */
export const isYear = (word: string, before = '') =>
  /^(19|20)\d\d$/.test(word) && !(word === '2008' && normalized(before) === 'peugeot');

export function vehicleQuery(text: string) {
  const clean = normalized(text)
    .replace(/\bbmw(?=\d)/g, 'bmw ')
    .replace(/\b([1-8])[- ]*(serisi|ser[iy]e?s?|series)\b/g, '$1 series');
  const words = clean
    .split(/\s+/)
    .map((w) => w.replace(/[^a-z0-9]/g, ''))
    .filter((w) => w && w !== 'model' && w !== 'yil' && w !== 'modeli');
  const year = words.find((w, i) => isYear(w, words[i - 1]));
  const bmw = words.indexOf('bmw');
  const digit = words[bmw + 1];
  const series =
    (bmw >= 0 || words.includes('series')) && /^[1-8]$/.test(digit) ? digit : undefined;
  const tokens = words
    .filter((w, i) => w !== year || !isYear(w, words[i - 1]))
    .filter((w) => !series || (w !== series && w !== 'series'))
    .map((w) => (w === 'vw' ? 'volkswagen' : w));
  return {
    year: Number(year) || undefined,
    /** The words together, as they stand in the key of the very model that was typed. */
    phrase: tokens.join(''),
    searchable: !!series || tokens.join('').length >= 2,
    matches: (item: ReturnType<typeof indexLabel>) =>
      (!series || item.series === series) && tokens.every((word) => item.key.includes(word)),
  };
}

/** Whether a photo shows the car as it was that year, as far as its generation was looked up. */
export const sameGeneration = ({ from, to }: { from?: number; to?: number }, year: number) =>
  !!from && !!to && from <= year && year <= to;
