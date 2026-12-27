// How large the amounts of the fill and odometer forms are drawn with the driver's text size.

export const ENTRY_SIZE = 52;
export const UNIT_SIZE = 22;
export const HINT_SIZE = 24;
/** What the number's field has to spare, which doesn't grow. */
const SPARE = 8;

/** As wide as its digits, so that the unit stands right after the number. */
export const digits = (text: string, size: number) =>
  [...text].reduce((width, sign) => width + size * (/\d/.test(sign) ? 0.65 : 0.3), SPARE);

/** As large as the driver's text size, as far as it fits. Below 1 only when it doesn't fit at 1. */
const scale = (fontScale: number, fits: number) => Math.min(Math.max(1, fontScale), fits);

/** For the typed amount with its "+" and unit, in a row `width` points wide. */
export function amountScale(amount: {
  raw: string;
  unit: string;
  plus: boolean;
  fontScale: number;
  width: number;
}) {
  const grows =
    digits(amount.raw, ENTRY_SIZE) -
    SPARE +
    (amount.plus ? ENTRY_SIZE * 0.65 : 0) +
    amount.unit.length * UNIT_SIZE * 0.65;
  return scale(amount.fontScale, (amount.width - SPARE) / grows);
}

/** For the question that stands in the empty field. */
export const hintScale = (hint: string, fontScale: number, width: number) =>
  scale(fontScale, width / (hint.length * HINT_SIZE * 0.55));
