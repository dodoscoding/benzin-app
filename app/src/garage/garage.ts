import { bundledPhoto } from './references';
import { fromByteArray, toByteArray } from 'base64-js';
import { decode, encode } from 'fast-png';
import catalog from './catalog.json';

import { parseVehicle, resolveImage } from './dynamic';
export { catalog };
export type Finish = { id: string; color: string };
export const red = '#b31b28';
export const validColor = (s: string) => typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s);
export const findCar = (id?: string) => catalog.find((car) => car.id === id) ?? parseVehicle(id);
export function readFinish(raw: string | null): Finish | undefined {
  try {
    const data = JSON.parse(raw || 'null');
    if (findCar(data?.id) && validColor(data.color)) return { id: data.id, color: data.color };
  } catch {
    return undefined;
  }
}

function normalize(value: string) {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .replace(/[^a-z0-9]/g, '');
}
export function search(query: string, kktcOnly = false) {
  const words = query.trim().split(/\s+/).map(normalize);
  return catalog.filter(({ name, year, kktc }) => {
    if (kktcOnly && !kktc) return false;
    const alias = name
      .replace('Volkswagen', 'VW')
      .replace(' Series', ' Serisi')
      .replace('A-Class', 'A Serisi')
      .replace('Mercedes-Benz', 'Mercedes');
    return words.every(
      (word) => normalize(name + year).includes(word) || normalize(alias + year).includes(word),
    );
  });
}

// Keep glass, neutral trim, highlights and alpha from the red reference.
export function paint(source: string, color: string) {
  if (!validColor(color)) throw Error('Invalid paint');
  const bytes = toByteArray(source);
  const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  if (header.getUint32(16) !== 600 || header.getUint32(20) !== 400)
    throw Error('Unexpected dimensions');
  const png = decode(bytes, { checkCrc: true });
  if (png.channels !== 4 || png.depth !== 8) throw Error('Expected RGBA');
  if (color === red) return source;
  const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255);
  const a = png.data;
  for (let i = 0; i < a.length; i += 4) {
    if (a[i + 3] < 200) continue;
    const r = a[i],
      g = a[i + 1],
      b = a[i + 2],
      lo = Math.min(g, b),
      chroma = r - lo;
    const strength = Math.min(
      1,
      Math.max(0, (r - Math.max(g, b) - 5) / 20),
      Math.max(0, 1.4 - (Math.abs(g - b) / Math.max(chroma, 1)) * 2),
    );
    if (!strength) continue;
    for (let k = 0; k < 3; k++)
      a[i + k] = Math.round(a[i + k] + strength * (lo + chroma * rgb[k] - a[i + k]));
  }
  return fromByteArray(encode(png, { zlib: { level: 1 } }));
}

export function catalogMatch(car: { name: string; year: number }) {
  return catalog.find(
    (item) => item.year === car.year && item.name.toLowerCase() === car.name.toLowerCase(),
  );
}

export async function loadBase(id: string, root: string, signal: AbortSignal, explicit = false) {
  const selected = findCar(id);
  if (!selected) throw Error('Unknown vehicle');
  const car = 'make' in selected ? (catalogMatch(selected) ?? selected) : selected;
  if ('make' in car && car.year >= 2020 && !explicit) return undefined;
  if ('png' in car && car.png === 'bundle:' + car.id) return bundledPhoto(car.id);
  const url =
    'make' in car
      ? await resolveImage(car, signal)
      : root
        ? root.replace(/\/$/, '') + '/' + car.id + '.png'
        : car.png;
  const response = await fetch(url, { signal });
  if (!response.ok) throw Error('Missing PNG');
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.length > 1500000) throw Error('Oversized PNG');
  return fromByteArray(bytes);
}
