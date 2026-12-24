import type { Finish } from '../garage/garage';

export const artworkKey = (finish?: Finish) => (finish ? finish.id + ':' + finish.color : '');
let current = { key: '', uri: '' };
const listeners = new Set<() => void>();
export function onArtwork(listener: () => void) {
  listeners.add(listener);
}
export function setArtwork(finish: Finish, uri: string) {
  const key = artworkKey(finish);
  if (current.key === key && current.uri === uri) return;
  current = { key, uri };
  listeners.forEach((fn) => fn());
}
export function artworkFor(finish?: Finish) {
  const key = artworkKey(finish);
  return { artKey: key, photo: key && key === current.key ? current.uri : '' };
}
