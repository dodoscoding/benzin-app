import { en } from './en';

export type Language = 'tr' | 'en';
/** Every text of the app, by its Turkish words. */
type Key = keyof typeof en;

type Names<T extends string> = T extends `${string}{${infer Name}}${infer Rest}`
  ? Name | Names<Rest>
  : never;
/** A text without values, for lists of names and messages. */
export type Text = { [K in Key]: [Names<K>] extends [never] ? K : never }[Key];
type Values<T extends string> = Record<Names<T>, string | number>;

let language: Language = 'tr';
const listeners = new Set<() => void>();

export const currentLanguage = () => language;

export function setLanguage(next: Language): void {
  if (next === language) return;
  language = next;
  listeners.forEach((listener) => listener());
}

/** Calls back after the language changed. Returns a function that stops this. */
export function onLanguageChanged(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * The text in the app's language, with its values filled in. Call it while drawing, not when a file
 * is loaded, or the text stays in the language of that moment.
 */
export function t<T extends Key>(
  text: T,
  ...[values]: [Names<T>] extends [never] ? [] : [Values<T>]
): string {
  const given = values as Record<string, string | number> | undefined;
  let words: string = text.replace(/\|.*$/, '');
  if (language === 'en') {
    const found: string | readonly [string, string] = en[text];
    words = typeof found === 'string' ? found : found[given?.n === 1 ? 0 : 1];
  }
  return given ? words.replace(/\{(\w+)\}/g, (_, name: string) => String(given[name])) : words;
}

/** A message from native code, which only knows Turkish. One that has no translation stays as it is. */
export const translated = (message: string) => (message in en ? t(message as Text) : message);

/** For dates and numbers. British English, as it has the day first and 24 hours like Turkish. */
export const locale = () => (language === 'tr' ? 'tr-TR' : 'en-GB');

/** Puts the language's decimal sign in a number written with a point or a comma. */
export const decimalSign = (written: number | string) =>
  String(written).replace(/[.,]/g, language === 'tr' ? ',' : '.');

export const percentText = (percent: number) => (language === 'tr' ? `%${percent}` : `${percent}%`);
