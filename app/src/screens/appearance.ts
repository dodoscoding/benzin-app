import { Appearance } from 'react-native';
import Storage from 'expo-sqlite/kv-store';
import { type Text } from '../i18n';

/** Light or dark, whatever the phone does, or 'auto' to follow it. */
export const APPEARANCES = ['auto', 'light', 'dark'] as const;
export type AppearanceChoice = (typeof APPEARANCES)[number];

export const APPEARANCE_NAMES: Record<AppearanceChoice, Text> = {
  auto: 'Telefonla aynı',
  light: 'Açık|tema',
  dark: 'Koyu',
};

const KEY = 'appearance';

/** The stored choice. Anything unknown, also nothing, follows the phone. */
export const appearanceFrom = (stored: string | null): AppearanceChoice =>
  APPEARANCES.find((choice) => choice === stored) ?? 'auto';

export function savedAppearance(): AppearanceChoice {
  try {
    return appearanceFrom(Storage.getItemSync(KEY));
  } catch {
    return 'auto';
  }
}

/** iOS keeps the choice per window, so it is set again whenever the app comes on screen. */
export function applyAppearance(): void {
  const choice = savedAppearance();
  if (choice !== 'auto') Appearance.setColorScheme(choice);
}

export function chooseAppearance(choice: AppearanceChoice): void {
  Appearance.setColorScheme(choice);
  try {
    Storage.setItemSync(KEY, choice);
  } catch {
    console.warn('Appearance not saved');
  }
}
