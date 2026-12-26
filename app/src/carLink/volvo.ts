import { t } from '../i18n';
/**
 * Volvo's Connected Vehicle API, with the application that an owner creates on
 * developer.volvocars.com. It gives the fuel in litres. For the tyres it only has warnings.
 */
import { carFuel, json, LinkError, type CarData } from './http';
import type { Proof } from './proof';

const OAUTH = 'https://auth.volvocars.com/realms/volvocars/protocol/openid-connect/';
const API = 'https://api.volvocars.com/connected-vehicle/v2/vehicles';
const SCOPE = 'openid offline_access conve:vehicle_relation conve:fuel_status';
/** Leads nowhere but to the phone itself, so that nobody else sees the code. */
export const VOLVO_REDIRECT = 'https://localhost/fuellog';

export type VolvoKeys = { apiKey: string; clientId: string; secret: string };
export type VolvoTokens = { access: string; refresh: string };

const form = (fields: Record<string, string>) =>
  Object.entries(fields)
    .map(([key, value]) => key + '=' + encodeURIComponent(value))
    .join('&');

export const volvoLoginUrl = (clientId: string, state: string, proof: Proof) =>
  OAUTH +
  'auth?' +
  form({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: VOLVO_REDIRECT,
    scope: SCOPE,
    state,
    code_challenge: proof.challenge,
    code_challenge_method: 'S256',
  });

/** The code in the address that the sign-in ended on, only if it belongs to this sign-in. */
export function volvoCode(address: string, state: string): string {
  const value = (name: string) => {
    const found = new RegExp('[?&]' + name + '=([^&#]+)').exec(address.trim());
    return found ? decodeURIComponent(found[1]!) : undefined;
  };
  const code = value('code');
  if (!code || value('state') !== state)
    throw new LinkError(
      t('Adres eksik veya bu girişe ait değil. Adres çubuğunun tamamını yapıştır.'),
    );
  return code;
}

async function token(
  { clientId, secret }: VolvoKeys,
  fields: Record<string, string>,
  failed: string,
): Promise<VolvoTokens> {
  const response = await fetch(OAUTH + 'token', {
    method: 'POST',
    headers: {
      Authorization:
        'Basic ' + btoa(encodeURIComponent(clientId) + ':' + encodeURIComponent(secret)),
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: form(fields),
  });
  const data = await json(response, failed);
  if (!data.access_token || !data.refresh_token) throw new LinkError(failed);
  return { access: data.access_token, refresh: data.refresh_token };
}

export const finishVolvoLogin = (keys: VolvoKeys, code: string, proof: Proof) =>
  token(
    keys,
    {
      grant_type: 'authorization_code',
      code,
      redirect_uri: VOLVO_REDIRECT,
      code_verifier: proof.verifier,
    },
    t('Volvo girişi tamamlanamadı. Client ID ve Client Secret’ı kontrol edip yeniden dene.'),
  );

/** Volvo gives a new refresh token every time, so the one returned has to be saved. */
export const refreshVolvo = (keys: VolvoKeys, refresh: string) =>
  token(
    keys,
    { grant_type: 'refresh_token', refresh_token: refresh },
    t('Volvo bağlantısı geçersiz. Hesabı yeniden bağla.'),
  );

const get = async (path: string, apiKey: string, access: string) => {
  const response = await fetch(API + path, {
    headers: {
      'vcc-api-key': apiKey,
      Authorization: 'Bearer ' + access,
      Accept: 'application/json',
    },
  });
  return (await json(response, t('Volvo yanıt vermedi. VCC API anahtarını kontrol et.'))).data;
};

export async function volvoCars(apiKey: string, access: string): Promise<string[]> {
  const cars = await get('', apiKey, access);
  return (Array.isArray(cars) ? cars : []).filter((car) => car?.vin).map((car) => String(car.vin));
}

export async function volvoData(apiKey: string, access: string, vin: string): Promise<CarData> {
  const amount = (await get('/' + encodeURIComponent(vin) + '/fuel', apiKey, access))?.fuelAmount;
  return { fuel: carFuel(amount?.value, amount?.timestamp), tyres: null };
}
