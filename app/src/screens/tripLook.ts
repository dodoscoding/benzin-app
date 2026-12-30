import storage from 'expo-sqlite/kv-store';
import type { Text } from '../i18n';

/** How the cards of the trips look: in the colours of their hour, or as a satellite photo. */
export const TRIP_LOOKS = ['colour', 'satellite'] as const;
export type TripLook = (typeof TRIP_LOOKS)[number];

export const TRIP_LOOK_NAMES: Record<TripLook, Text> = {
  colour: 'Renkli',
  satellite: 'Uydu',
};

const KEY = 'tripLook';
const listeners = new Set<() => void>();

/** The stored choice. Anything unknown, also nothing, is the first look. */
export const tripLookFrom = (stored: string | null): TripLook =>
  TRIP_LOOKS.find((look) => look === stored) ?? 'colour';

export function savedTripLook(): TripLook {
  try {
    return tripLookFrom(storage.getItemSync(KEY));
  } catch {
    return 'colour';
  }
}

export function chooseTripLook(look: TripLook): void {
  try {
    storage.setItemSync(KEY, look);
  } catch {
    console.warn('Look of the trips not saved');
    return;
  }
  listeners.forEach((listener) => listener());
}

/** Calls back after another look was chosen. Returns a function that stops this. */
export function onTripLookChanged(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
