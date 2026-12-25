import type { Finish } from '../garage/garage';

export const artworkKey = (finish?: Finish) => (finish ? finish.id + ':' + finish.color : '');
const photos = new Map<string, string>();
const listeners = new Set<() => void>();
export function onArtwork(listener: () => void) {
  listeners.add(listener);
}
export function setArtwork(finish: Finish, uri: string) {
  const key = artworkKey(finish);
  if (photos.get(key) === uri) return;
  photos.delete(key);
  photos.set(key, uri);
  if (photos.size > 5) photos.delete(photos.keys().next().value!);
  listeners.forEach((fn) => fn());
}
export function artworkFor(finish?: Finish) {
  const key = artworkKey(finish);
  return { artKey: key, photo: photos.get(key) ?? '' };
}
