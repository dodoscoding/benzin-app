import { bundledPhoto } from './references';
import { fromByteArray, toByteArray } from 'base64-js';
import { decode, encode } from 'fast-png';
import { indexLabel, vehicleQuery } from './match';
import catalog from './catalog.json';
import { stanceFrom, type Stance } from '../screens/stance';

export { catalog };
export type Finish = { id: string; color: string };
export const red = '#b31b28';
export const validColor = (s: string) => typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s);
export const findCar = (id?: string) => catalog.find((car) => car.id === id);
export function readFinish(raw: string | null): Finish | undefined {
  try {
    const data = JSON.parse(raw || 'null');
    if (findCar(data?.id) && validColor(data.color)) return { id: data.id, color: data.color };
  } catch {
    return undefined;
  }
}

export function search(query: string, kktcOnly = false) {
  const q = vehicleQuery(query);
  return catalog.filter(({ name, year, kktc }) => {
    if (kktcOnly && !kktc) return false;
    if (q.year && q.year !== year) return false;
    const alias = name.replace('A-Class', 'A Serisi').replace('Mercedes-Benz', 'Mercedes');
    return q.matches(indexLabel(name)) || q.matches(indexLabel(alias));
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
  // Keep existing saved white finishes compatible with the neutral white swatch.
  const pigment = color.toLowerCase() === '#f6f5ef' ? '#fafbfc' : color;
  const rgb = [1, 3, 5].map((i) => parseInt(pigment.slice(i, i + 2), 16) / 255);
  // A white panel reflects much more diffuse light than the red reference.
  // Compress only bright neutral paints, keeping deep creases and specular detail.
  const white = Math.max(0, Math.min(1, (Math.min(...rgb) - 0.72) / 0.21));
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
    const mask = strength + white * (Math.sqrt(strength) - strength);
    const lift = white * (255 - r) * (1 - Math.exp(-r / 105)) * Math.min(1, r / 80);
    for (let k = 0; k < 3; k++) {
      const target = lo + chroma * rgb[k] + lift * rgb[k];
      a[i + k] = Math.round(a[i + k] + mask * (target - a[i + k]));
    }
  }
  return fromByteArray(encode(png, { zlib: { level: 1 } }));
}

/** Finds where a garage photo's wheels touch the ground, or undefined when it can't tell. */
export const readStance = (source: string) => stanceOf(pixelsOf(source));

export const pixelsOf = (source: string) => decode(toByteArray(source));

export function stanceOf({ data, width, height }: ReturnType<typeof pixelsOf>): Stance | undefined {
  // The lowest solid pixel of every column. The soft shadow in some photos isn't solid.
  const lowest: number[] = [];
  for (let x = 0; x < width; x++) {
    let y = height - 1;
    while (y >= 0 && data[(y * width + x) * 4 + 3] <= 200) y--;
    lowest.push(y);
  }
  return stanceFrom(lowest, width, height);
}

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
