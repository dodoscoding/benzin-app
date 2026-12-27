/**
 * FordConnect Query, with the application that an owner creates for personal use on
 * developer.ford.com. One sign-in is for one car. Ford documents the values but not the sign-in,
 * which follows github.com/marq24/ha-fordconnect-query.
 */
import { t } from '../i18n';
import type { Wheel } from '../weather/advice';
import { form, json, LinkError, type CarData, type CarFuel, type CarTyres } from './http';

const BASE = 'https://api.vehicle.ford.com/';
const TOKEN = BASE + 'dah2vb2cprod.onmicrosoft.com/oauth2/v2.0/token?p=B2C_1A_FCON_AUTHORIZE';
/** Leads nowhere but to the phone itself, so that nobody else sees the code. */
export const FORD_REDIRECT = 'https://localhost/fuellog';

export type FordKeys = { clientId: string; secret: string };
export type FordTokens = { access: string; refresh: string };

/** Ford takes a state of 16 characters at most. */
export const fordLoginUrl = (clientId: string, state: string) =>
  BASE +
  'fcon-public/v1/auth/init?' +
  form({ response_type: 'code', client_id: clientId, redirect_uri: FORD_REDIRECT, state });

async function token(keys: FordKeys, fields: Record<string, string>, failed: string, before = '') {
  const response = await fetch(TOKEN, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: form({ client_id: keys.clientId, client_secret: keys.secret, ...fields }),
  });
  const data = await json(response, failed);
  const refresh = data.refresh_token || before;
  if (!data.access_token || !refresh) throw new LinkError(failed);
  return { access: String(data.access_token), refresh: String(refresh) };
}

export const finishFordLogin = (keys: FordKeys, code: string): Promise<FordTokens> =>
  token(
    keys,
    { grant_type: 'authorization_code', code, redirect_uri: FORD_REDIRECT },
    t('Ford girişi tamamlanamadı. Anahtarlar yeniyse iki saat bekleyip yeniden dene.'),
  );

/** The refresh token may be a new one, so the one returned has to be saved. */
export const refreshFord = (keys: FordKeys, refresh: string): Promise<FordTokens> =>
  token(
    keys,
    { grant_type: 'refresh_token', refresh_token: refresh },
    t('Ford bağlantısı geçersiz. Ford yılda bir yeniden giriş ister. Hesabı yeniden bağla.'),
    refresh,
  );

const get = async (path: string, access: string) =>
  json(
    await fetch(BASE + 'fcon-query/v1/' + path, {
      headers: { Authorization: 'Bearer ' + access, Accept: 'application/json' },
    }),
    t('Araç bilgisi alınamadı.'),
  );

/** The car that the owner chose while signing in. */
export async function fordCar(access: string): Promise<{ vin: string; name: string }[]> {
  const data = await get('garage', access);
  const list = Array.isArray(data) ? data : (data?.vehicles ?? [data]);
  return (list as any[])
    .filter((car) => car?.vin)
    .map((car) => ({ vin: String(car.vin), name: String(car.nickName || car.modelName || '') }));
}

const PLACES: Record<string, Wheel> = {
  FRONT_LEFT: 'frontLeft',
  FRONT_RIGHT: 'frontRight',
  REAR_LEFT: 'rearLeft',
  REAR_RIGHT: 'rearRight',
};

export async function fordData(access: string): Promise<CarData> {
  const data = await get('telemetry', access);
  const metrics = data?.metrics ?? {};
  // Each value has its own time. Some come without one, then the answer's own counts.
  const timeOf = (metric: any) => Date.parse(metric?.updateTime ?? data?.updateTime);

  const percent = Number(metrics.fuelLevel?.value ?? NaN);
  const reported = timeOf(metrics.fuelLevel);
  const fuel: CarFuel | null =
    reported && percent > 0 && percent <= 100 ? { level: percent / 100, time: reported } : null;

  const wheels = (Array.isArray(metrics.tirePressure) ? metrics.tirePressure : []).filter(
    (tyre: any) => tyre?.vehicleWheel in PLACES,
  );
  const pressures = Object.fromEntries(
    wheels.map((tyre: any) => [PLACES[tyre.vehicleWheel], Number(tyre.value ?? NaN) / 100]),
  ) as Record<Wheel, number>;
  const bars = Object.values(pressures);
  const time = Math.min(...wheels.map(timeOf));
  const real = bars.length === 4 && bars.every((bar) => bar >= 0.5 && bar <= 6);
  const tyres: CarTyres | null = real && time ? { time, pressures } : null;

  if (!fuel && !tyres) throw new LinkError(t('Araç yakıt veya lastik basıncı bildirmiyor.'));
  return { fuel, tyres };
}
