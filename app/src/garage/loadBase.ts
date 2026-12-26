import { fromByteArray } from 'base64-js';
import { findCar } from './garage';
import { bundledPhoto } from './references';

export async function loadBase(id: string, root: string, signal: AbortSignal) {
  const car = findCar(id);
  if (!car) throw Error('Unknown vehicle');
  if ('png' in car && car.png === 'bundle:' + car.id) return bundledPhoto(car.id);
  const url = root ? root.replace(/\/$/, '') + '/' + id + '.png' : car.png;
  const response = await fetch(url, { signal });
  if (!response.ok) throw Error('Missing PNG');
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.length > 1500000) throw Error('Oversized PNG');
  return fromByteArray(bytes);
}
