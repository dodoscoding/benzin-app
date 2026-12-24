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

it('keeps the right photo for each vehicle and paint when switching widgets', () => {
  const a = { id: 'golf', color: '#123456' };
  const b = { id: 'golf', color: '#ffffff' };
  const c = { id: 'sedan', color: '#ffffff' };
  setArtwork(a, 'first');
  setArtwork(b, 'second');
  setArtwork(c, 'third');
  expect(artworkFor(a).photo).toBe('first');
  expect(artworkFor(b).photo).toBe('second');
  expect(artworkFor(c).photo).toBe('third');
  expect(artworkFor().photo).toBe('');
});
