import { expect, it } from 'vitest';
import { placeIcon } from './placeIcon';

it('shows the chosen picture only for a place with its own name', () => {
  expect(placeIcon('other', 'gym')).toBe('gym');
  expect(placeIcon('home', 'gym')).toBe('home');
  expect(placeIcon('station')).toBe('pump');
  expect(placeIcon('other')).toBe('place');
  expect(placeIcon('other', 'fromALaterVersion')).toBe('place');
});
