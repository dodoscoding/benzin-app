import storage from 'expo-sqlite/kv-store';
import type { Text } from '../i18n';
import type { SpotKind } from './spots';

export const LAYERS: readonly { kind: SpotKind; label: Text }[] = [
  { kind: 'station', label: 'Benzinlik' },
  { kind: 'repair', label: 'Tamirci ve lastikçi' },
  { kind: 'parking', label: 'Otopark' },
  { kind: 'own', label: 'Yerlerim' },
  { kind: 'car', label: 'Arabam' },
];

const KEY = 'mapLayersOff';

/** What is stored are the ones switched off, so that a layer of a later version starts switched on. */
export function layersOffFrom(stored: string | null): SpotKind[] {
  try {
    const off: unknown = JSON.parse(stored ?? '[]');
    return Array.isArray(off)
      ? LAYERS.map(({ kind }) => kind).filter((kind) => off.includes(kind))
      : [];
  } catch {
    return [];
  }
}

export function savedLayersOff(): SpotKind[] {
  try {
    return layersOffFrom(storage.getItemSync(KEY));
  } catch {
    return [];
  }
}

/** The choice as it is after a tap. A failure to keep it is only logged: the map follows anyway. */
export function switchLayer(off: readonly SpotKind[], kind: SpotKind): SpotKind[] {
  const next = off.includes(kind) ? off.filter((one) => one !== kind) : [...off, kind];
  try {
    storage.setItemSync(KEY, JSON.stringify(next));
  } catch {
    console.warn('Layers of the map not saved');
  }
  return next;
}

/** Apple's drawn map, or its pictures from above. */
export type Look = 'drawn' | 'satellite';
const LOOK_KEY = 'mapLook';

export function savedLook(): Look {
  try {
    return storage.getItemSync(LOOK_KEY) === 'satellite' ? 'satellite' : 'drawn';
  } catch {
    return 'drawn';
  }
}

export function switchLook(look: Look): Look {
  const next = look === 'drawn' ? 'satellite' : 'drawn';
  try {
    storage.setItemSync(LOOK_KEY, next);
  } catch {
    console.warn('Look of the map not saved');
  }
  return next;
}
