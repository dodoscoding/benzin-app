import models from './models.json';

const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .replace(/[^a-z0-9]/g, '');
type Row = [string, string, number[][]];
const index = (models as Row[]).map(([make, model, periods]) => ({
  make,
  model,
  periods,
  key: fold(make + model),
}));
export function suggestions(query: string) {
  const key = fold(query);
  return key ? index.filter((entry) => entry.key.includes(key)).slice(0, 8) : [];
}

export function vehicle(make: string, model: string, year: number) {
  make = make.trim().replace(/ +/g, ' ');
  model = model.trim().replace(/ +/g, ' ');
  if (
    ![make, model].every((s) => s.length <= 80 && !/[\p{C}]/u.test(s) && /[\p{L}\p{N}]/u.test(s)) ||
    !Number.isInteger(year) ||
    year < 1900 ||
    year > new Date().getFullYear() + 1
  )
    return;
  const id = ['api', year, encodeURIComponent(make), encodeURIComponent(model)].join(':');
  return { id, make, model, name: make + ' ' + model, year };
}
export function parseVehicle(id?: string) {
  if (typeof id !== 'string' || !id.startsWith('api:')) return;
  try {
    const [, year, make, model] = id.split(':');
    const car = vehicle(decodeURIComponent(make), decodeURIComponent(model), Number(year));
    if (car?.id === id) return car;
  } catch {
    return;
  }
}

export class ImageError extends Error {}
function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    function abort() {
      clearTimeout(timer);
      reject(Error('Aborted'));
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', abort);
      resolve();
    }, ms);
    if (signal.aborted) abort();
    else signal.addEventListener('abort', abort, { once: true });
  });
}

export async function resolveImage(
  car: NonNullable<ReturnType<typeof vehicle>>,
  signal: AbortSignal,
) {
  const url = garageUrl(car, 'image');
  for (let attempt = 0; attempt < 6; attempt++) {
    const response = await fetch(url, {
      headers: { 'X-Garage': '1', 'X-Garage-Provider': 'CarImagery' },
      signal,
    });
    if (response.status === 402) throw new ImageError('Görsel kotası veya hesap onayı gerekiyor.');
    if (response.status === 422 || response.status === 400)
      throw new ImageError('Marka, model ve yılı kontrol et.');
    if (response.status === 429) throw new ImageError('Çok fazla istek gönderildi. Biraz bekle.');
    if (!response.ok) throw new ImageError('Görsel servisine ulaşılamadı.');
    const data = await response.json();
    if (response.status === 202) {
      const seconds = Number(data.retry);
      if (attempt === 5 || !Number.isFinite(seconds) || seconds > 60) break;
      await wait(Math.max(2, seconds) * 1000, signal);
      continue;
    }
    if (
      typeof data.png !== 'string' ||
      !/^https:\/\/api\.carimageryapi\.com\/img\/[a-f0-9]{2}\/[a-f0-9]+\.png$/.test(data.png)
    )
      throw Error('Invalid image URL');
    return data.png;
  }
  throw new ImageError('Görsel hazırlanıyor. Biraz sonra tekrar dene.');
}

export function garageUrl(car: NonNullable<ReturnType<typeof vehicle>>, path: 'image' | 'check') {
  const root =
    process.env.EXPO_PUBLIC_GARAGE_API ||
    (typeof __DEV__ !== 'undefined' && __DEV__ ? 'http://127.0.0.1:8791' : '');
  if (!root.startsWith('https://') && root !== 'http://127.0.0.1:8791')
    throw new ImageError('Dinamik görsel servisi ayarlanmadı.');
  const query = new URLSearchParams({ make: car.make, model: car.model, year: String(car.year) });
  return root.replace(/\/$/, '') + '/' + path + '?' + query.toString();
}
