import type { PlaceKind } from './visits';

export const placeIcon = (kind: PlaceKind): Exclude<PlaceKind, 'other'> | 'place' =>
  (kind === 'other' ? 'place' : kind);
