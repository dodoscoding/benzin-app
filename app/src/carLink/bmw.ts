/**
 * BMW CarData for a driver's own car, with the client ID that the driver creates on BMW's site.
 * Everything goes straight from the phone to BMW. MINI shares this service.
 */
import { carFuel, json, LinkError, type CarFuel } from './http';
import { t } from '../i18n';

const OAUTH = 'https://customer.bmwgroup.com/gcdm/oauth/';
const API = 'https://api-cardata.bmwgroup.com/customers/';
const FUEL = 'vehicle.drivetrain.fuelSystem.remainingFuel';
const RETRY = 'BMW bağlantısı geçersiz. Hesabı yeniden bağla.';

export type Proof = { verifier: string; challenge: string };
export type Tokens = { access: string; refresh: string };

export const isClientId = (id: string) => /^[a-zA-Z0-9_-]{8,128}$/.test(id);

const form = (path: string, fields: Record<string, string>) =>
  fetch(OAUTH + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: Object.entries(fields)
      .map(([key, value]) => key + '=' + encodeURIComponent(value))
      .join('&'),
  });

/** Starts the sign-in. The driver approves `code` on BMW's page, then `finishLogin` gets the tokens. */
export async function startLogin(clientId: string, proof: Proof) {
  const data = await json(
    await form('device/code', {
      client_id: clientId,
      response_type: 'device_code',
      scope: 'authenticate_user openid cardata:api:read',
      code_challenge: proof.challenge,
      code_challenge_method: 'S256',
    }),
    t('BMW bağlantıyı başlatmadı. Client ID’yi ve CarData API iznini kontrol et.'),
  );
  const url = data.verification_uri_complete ?? data.verification_uri;
  // Only ever open a BMW page.
  if (!data.device_code || !/^https:\/\/(?:[a-z0-9-]+\.)*bmw(?:group)?\.com\//i.test(url))
    throw new LinkError(t('BMW beklenmeyen bir yanıt verdi.'));
  return { url: String(url), code: String(data.user_code), deviceCode: String(data.device_code) };
}

function tokens(data: any): Tokens {
  if (!data.access_token || !data.refresh_token) throw new LinkError(t(RETRY));
  return { access: data.access_token, refresh: data.refresh_token };
}

/** The tokens once the driver has approved the code on BMW's page. */
export async function finishLogin(clientId: string, deviceCode: string, proof: Proof) {
  const response = await form('token', {
    client_id: clientId,
    device_code: deviceCode,
    code_verifier: proof.verifier,
    grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
  });
  return tokens(await json(response, t('BMW onayı henüz gelmedi. Kodu onaylayıp tekrar dene.')));
}

/** BMW gives a new refresh token every time, so the one returned has to be saved. */
export async function refresh(clientId: string, refreshToken: string) {
  const response = await form('token', {
    client_id: clientId,
    refresh_token: refreshToken,
    grant_type: 'refresh_token',
  });
  return tokens(await json(response, t(RETRY)));
}

const api = (path: string, access: string, body?: object) =>
  fetch(API + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization: 'Bearer ' + access,
      'x-version': 'v1',
      Accept: 'application/json',
      ...(body && { 'Content-Type': 'application/json' }),
    },
    body: body && JSON.stringify(body),
  });

/** The cars for which this account is the main user. */
export async function ownCars(access: string): Promise<string[]> {
  const data = await json(await api('vehicles/mappings', access), t('BMW araç listesi alınamadı.'));
  return (Array.isArray(data) ? data : [data])
    .filter((car) => car?.mappingType === 'PRIMARY' && car.vin)
    .map((car) => String(car.vin));
}

/** BMW only answers for values listed in a "container", which is made once and then reused. */
export async function createContainer(access: string): Promise<string> {
  const data = await json(
    await api('containers', access, {
      name: 'FueLLog',
      purpose: 'Fuel level',
      technicalDescriptors: [FUEL],
    }),
    t('BMW veri listesi oluşturulamadı.'),
  );
  if (!data.containerId) throw new LinkError(t('BMW veri listesi oluşturulamadı.'));
  return String(data.containerId);
}

export async function fuel(access: string, vin: string, containerId: string): Promise<CarFuel> {
  const path = `vehicles/${encodeURIComponent(vin)}/telematicData?containerId=${encodeURIComponent(containerId)}`;
  const data = await json(await api(path, access), t('BMW yakıt bilgisi alınamadı.'));
  const item = data.telematicData?.[FUEL];
  return carFuel(item?.value, item?.timestamp);
}
