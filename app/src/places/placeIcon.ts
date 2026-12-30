import type { PlaceKind } from './visits';

/** What the driver can choose from for a place with a name of its own. The first is there unasked. */
export const OWN_ICONS = [
  'place',
  'home',
  'heart',
  'cart',
  'gym',
  'food',
  'health',
  'sea',
  'work',
  'star',
] as const;
export type OwnIcon = (typeof OWN_ICONS)[number];

/** A picture that was saved. A later version of the app may know others. */
export const ownIcon = (icon: string | null | undefined): OwnIcon =>
  OWN_ICONS.find((one) => one === icon) ?? 'place';

export const placeIcon = (
  kind: PlaceKind,
  icon?: string | null,
): OwnIcon | 'home' | 'work' | 'school' | 'pump' => {
  if (kind === 'station') return 'pump';
  return kind === 'other' ? ownIcon(icon) : kind;
};

/** Behind its white picture, on a map of either colour. */
export const markColor = (kind: PlaceKind) => (kind === 'station' ? '#0b7d63' : '#6d4bd8');
