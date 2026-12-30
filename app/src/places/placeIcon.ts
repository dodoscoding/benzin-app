import type { PlaceKind } from './visits';

export const placeIcon = (kind: PlaceKind): 'home' | 'work' | 'school' | 'pump' | 'place' => {
  if (kind === 'station') return 'pump';
  return kind === 'other' ? 'place' : kind;
};

/** Behind a white icon, on the maps and in the row of places. */
export const markColor = (kind: PlaceKind) => (kind === 'station' ? '#0b7d63' : '#6d4bd8');
