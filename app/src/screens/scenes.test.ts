import { describe, expect, it } from 'vitest';
import { scatter, sceneFrom, SCENES } from './scenes';

describe('Scenes', () => {
  it('keeps a stored choice and falls back to the first scene', () => {
    expect(sceneFrom('snow')).toBe('snow');
    expect(sceneFrom('plain')).toBe('plain');
    expect(sceneFrom(null)).toBe(SCENES[0]);
    expect(sceneFrom('beach')).toBe(SCENES[0]);
  });
  it('scatters the same drops every time, within the tile', () => {
    const drops = scatter(50, 200, 300, 7);
    expect(scatter(50, 200, 300, 7)).toEqual(drops);
    expect(drops.every(({ x, y }) => x >= 0 && x <= 200 && y >= 0 && y <= 300)).toBe(true);
  });
});
