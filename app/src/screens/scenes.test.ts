import { describe, expect, it } from 'vitest';
import { choiceFrom, scatter } from './scenes';

describe('Scenes', () => {
  it('keeps a stored choice and falls back to the sunset', () => {
    expect(choiceFrom('snow')).toBe('snow');
    expect(choiceFrom('plain')).toBe('plain');
    expect(choiceFrom('auto')).toBe('auto');
    expect(choiceFrom(null)).toBe('sunset');
    expect(choiceFrom('beach')).toBe('sunset');
  });
  it('scatters the same drops every time, within the tile', () => {
    const drops = scatter(50, 200, 300, 7);
    expect(scatter(50, 200, 300, 7)).toEqual(drops);
    expect(drops.every(({ x, y }) => x >= 0 && x <= 200 && y >= 0 && y <= 300)).toBe(true);
  });
});
