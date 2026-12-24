import { it, expect } from 'vitest';
import { artworkFor, setArtwork } from './artwork';
it('shows only the selected car and paint, even if an earlier image arrives late', () => {
  const finish = { id: 'c180', color: '#112233' };
  setArtwork(finish, 'data:image/png;base64,example');
  expect(artworkFor(finish).photo).toContain('example');
  expect(artworkFor({ ...finish, color: '#ffffff' }).photo).toBe('');
  expect(artworkFor({ ...finish, id: 'golf' }).photo).toBe('');
  expect(artworkFor().photo).toBe('');
});
