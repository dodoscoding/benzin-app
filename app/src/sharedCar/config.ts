import Constants from 'expo-constants';

/** The Firebase project that carries shared cars between phones. */
export type SharingConfig = { url: string; key: string };

/** Missing in a build without the project's file (see app.config.js). Cars then only go as a file. */
export function sharingConfig(): SharingConfig | null {
  const found = Constants.expoConfig?.extra?.sharing as Partial<SharingConfig> | undefined;
  return found?.url && found.key ? { url: found.url, key: found.key } : null;
}
