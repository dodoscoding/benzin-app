/**
 * Hyundai, Kia and Genesis in Europe, with the client ID and secret that an owner creates for their own car
 * in Pleos Playground, "My Vehicle Data API". Documented at document.pleos.ai.
 */
import { t } from '../i18n';
import type { Wheel } from '../weather/advice';
import { json, LinkError, type CarData, type CarFuel, type CarTyres } from './http';

const API = 'https://api.pleos.ai/v1/';
const REFUSED = 'Client ID ve Client Secret kabul edilmedi. Süresi dolduysa Pleos’ta yenile.';

export type PleosBrand = 'hyundai' | 'kia' | 'genesis';
export type PleosKeys = { brand: PleosBrand; clientId: string; secret: string };
export type PleosCar = { vin: string; name: string };

async function signIn({ brand, clientId, secret }: PleosKeys) {
  const response = await fetch(API + 'auth/personal-token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', Brand: brand },
    body: JSON.stringify({ clientId, clientSecret: secret }),
  });
  const token = (await json(response, t(REFUSED))).data?.accessToken;
  if (!token) throw new LinkError(t(REFUSED));
  return async (path: string) => {
    const answer = await fetch(API + 'vehicles/' + path, {
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/json', Brand: brand },
    });
    return (await json(answer, t('Araç bilgisi alınamadı.'))).data;
  };
}

/** The cars that the key covers. */
export async function pleosCars(keys: PleosKeys): Promise<PleosCar[]> {
  const get = await signIn(keys);
  const data = await get('consent');
  const list: any[] = Array.isArray(data)
    ? data
    : (Object.values(data ?? {}).find((value) => Array.isArray(value)) ?? []);
  return list
    .filter((car) => car?.vin)
    .map((car) => ({ vin: String(car.vin), name: String(car.nickname || car.sellname || '') }));
}

/** Null without an engine, and for 0, which stands for a level the car doesn't know. */
function fuelOf(data: any): CarFuel | null {
  const percent = Number(data?.engine?.fuelLevel ?? NaN);
  const time = Date.parse(data?.timestamp);
  return percent > 0 && percent <= 100 && time ? { level: percent / 100, time } : null;
}

/** What the numbers stand for, as Pleos documents it. 255 is "invalid" in every unit. */
const IN_BAR: Record<string, (value: number) => number> = {
  psi: (value) => value / 14.5038,
  kpa: (value) => (value * 5) / 100,
  bar: (value) => value / 10,
};

function tyresOf(data: any): CarTyres | null {
  const time = Date.parse(data?.timestamp);
  const pressure = (row: number, side: 'left' | 'right') => {
    const axle = data?.tire?.[row];
    const value = Number(axle?.[side] ?? NaN);
    return value === 255 ? NaN : (IN_BAR[String(axle?.unit).toLowerCase()]?.(value) ?? NaN);
  };
  const pressures: Record<Wheel, number> = {
    frontLeft: pressure(0, 'left'),
    frontRight: pressure(0, 'right'),
    rearLeft: pressure(1, 'left'),
    rearRight: pressure(1, 'right'),
  };
  const real = Object.values(pressures).every((bar) => bar >= 0.5 && bar <= 6);
  return real && time ? { time, pressures } : null;
}

/** One of the two may fail or be missing: not every model reports both. */
export async function pleosData(keys: PleosKeys, vin: string): Promise<CarData> {
  const get = await signIn(keys);
  const car = encodeURIComponent(vin);
  const [engine, status] = await Promise.allSettled([
    get(car + '/powertrains'),
    get(car + '/status'),
  ]);
  if (engine.status === 'rejected' && status.status === 'rejected') throw engine.reason;
  const fuel = engine.status === 'fulfilled' ? fuelOf(engine.value) : null;
  const tyres = status.status === 'fulfilled' ? tyresOf(status.value) : null;
  if (!fuel && !tyres) throw new LinkError(t('Araç yakıt veya lastik basıncı bildirmiyor.'));
  return { fuel, tyres };
}
