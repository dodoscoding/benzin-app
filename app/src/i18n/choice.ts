import { Settings } from 'react-native';
import Storage from 'expo-sqlite/kv-store';
import { setLanguage, type Language } from '.';

/** A language of the app, whatever the phone's is, or 'auto' to follow the phone. */
export const LANGUAGES = ['auto', 'tr', 'en'] as const;
export type LanguageChoice = (typeof LANGUAGES)[number];

const KEY = 'language';

/** The stored choice. Anything unknown, also nothing, follows the phone. */
export const languageFrom = (stored: string | null): LanguageChoice =>
  LANGUAGES.find((choice) => choice === stored) ?? 'auto';

export function savedLanguage(): LanguageChoice {
  try {
    return languageFrom(Storage.getItemSync(KEY));
  } catch {
    return 'auto';
  }
}

/**
 * The phone's first language if the app has it, and else English. iOS keeps the list of languages
 * among the settings every app can read, and puts a language chosen for this app alone first.
 */
export function phoneLanguage(): Language {
  const languages: unknown = Settings.get('AppleLanguages');
  const first: unknown = Array.isArray(languages) ? languages[0] : undefined;
  if (typeof first !== 'string') return 'tr';
  return /^tr\b/i.test(first) ? 'tr' : 'en';
}

const apply = (choice: LanguageChoice) => setLanguage(choice === 'auto' ? phoneLanguage() : choice);

/** Call at every launch before anything makes a text, also for a widget or a notification. */
export function applyLanguage(): void {
  apply(savedLanguage());
}

export function chooseLanguage(choice: LanguageChoice): void {
  apply(choice);
  try {
    Storage.setItemSync(KEY, choice);
  } catch {
    console.warn('Language not saved');
  }
}
