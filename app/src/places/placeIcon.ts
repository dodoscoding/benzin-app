import type { PlaceKind } from './visits';

export const placeIcon = (kind: PlaceKind): 'home' | 'work' | 'school' | 'pump' | 'place' => {
  if (kind === 'station') return 'pump';
  return kind === 'other' ? 'place' : kind;
};
