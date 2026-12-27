/**
 * Jaguar and Land Rover's Data Hub, for an owner's own car. Documented at developer.jlr.com. There
 * is no secret to copy: the phone signs every request with its key (private_key_jwt and DPoP).
 * What the documents leave open follows github.com/willbeeching/ha-jlr-incontrol, which measured it.
 */
import { CryptoDigestAlgorithm, CryptoEncoding, digestStringAsync } from 'expo-crypto';
import { carKeys } from '../../modules/car-keys';
import { t } from '../i18n';
import { WHEELS, type Wheel } from '../weather/advice';
import { publicNumbers, urlSafe } from './certificate';
import { form, json, LinkError, type CarData, type CarFuel, type CarTyres } from './http';
import { readJlrKey, type JlrKey } from './jlrKey';
import { randomText, type Proof } from './proof';

const AUTH = 'https://auth.jlr-vcdp.com/realms/public/protocol/openid-connect/';
const TOKEN = AUTH + 'token';
const API = 'https://data.jlr-vcdp.com/v1/vehicles/';
const RETRY = 'Bağlantı geçersiz. Hesabı yeniden bağla.';

export type JlrTokens = { access: string; refresh: string; vins: string[] };

const encode = (part: object) => urlSafe(btoa(JSON.stringify(part)));

async function signed(key: JlrKey, header: object, claims: object): Promise<string> {
  const text = encode({ alg: 'PS256', ...header }) + '.' + encode(claims);
  return text + '.' + urlSafe(await carKeys().sign(key.privateKey, btoa(text), true));
}

async function ownKey(): Promise<JlrKey> {
  const key = await readJlrKey();
  if (!key) throw new LinkError(t('Sertifikanın süresi doldu. Hesabı yeniden bağla.'));
  return key;
}

const seconds = () => Math.floor(Date.now() / 1000);

/** Shows that whoever sends the request has the key, also for a token that was given to it. */
async function proofOf(key: JlrKey, method: string, url: string, access?: string) {
  const hash =
    access &&
    (await digestStringAsync(CryptoDigestAlgorithm.SHA256, access, {
      encoding: CryptoEncoding.BASE64,
    }));
  return signed(
    key,
    { typ: 'dpop+jwt', jwk: { kty: 'RSA', ...publicNumbers(key.publicKey) } },
    {
      jti: randomText(),
      htm: method,
      htu: url,
      iat: seconds(),
      ...(hash && { ath: urlSafe(hash) }),
    },
  );
}

async function post(url: string, clientId: string, fields: Record<string, string>) {
  const key = await ownKey();
  const now = seconds();
  const assertion = await signed(
    key,
    { typ: 'JWT' },
    { iss: clientId, sub: clientId, aud: TOKEN, jti: randomText(), iat: now, exp: now + 300 },
  );
  return fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
      ...(url === TOKEN && { DPoP: await proofOf(key, 'POST', url) }),
    },
    body: form({
      client_id: clientId,
      client_assertion_type: 'urn:ietf:params:oauth:client-assertion-type:jwt-bearer',
      client_assertion: assertion,
      ...fields,
    }),
  });
}

/** Starts the sign-in. The driver approves `code` on JLR's page, then `finishJlr` gets the tokens. */
export async function startJlr(clientId: string, proof: Proof) {
  const data = await json(
    await post(AUTH + 'auth/device', clientId, {
      response_type: 'device_code',
      code_challenge: proof.challenge,
      code_challenge_method: 'S256',
    }),
    t('Bağlantı başlatılamadı. Client ID’yi ve yapıştırdığın sertifikayı kontrol et.'),
  );
  const url = data.verification_uri_complete ?? data.verification_uri;
  // Only ever open a page of JLR.
  if (!data.device_code || !/^https:\/\/(?:[a-z0-9-]+\.)*(?:jlr|jlr-vcdp)\.com\//i.test(url))
    throw new LinkError(t('Beklenmeyen bir yanıt geldi.'));
  return { url: String(url), code: String(data.user_code), deviceCode: String(data.device_code) };
}

function tokens(data: any, before = ''): JlrTokens {
  const refresh = data.refresh_token || before;
  if (!data.access_token || !refresh) throw new LinkError(t(RETRY));
  let vins: unknown;
  try {
    // The cars are only named inside the token.
    const claims = String(data.access_token).split('.')[1]!;
    vins = JSON.parse(atob(claims.replace(/-/g, '+').replace(/_/g, '/'))).vehicles;
  } catch {
    vins = [];
  }
  return {
    access: data.access_token,
    refresh,
    vins: Array.isArray(vins) ? vins.filter((vin) => typeof vin === 'string') : [],
  };
}

export async function finishJlr(clientId: string, deviceCode: string, proof: Proof) {
  const response = await post(TOKEN, clientId, {
    grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
    device_code: deviceCode,
    code_verifier: proof.verifier,
  });
  return tokens(await json(response, t('Onay henüz gelmedi. Kodu onaylayıp tekrar dene.')));
}

/** The refresh token may be a new one, so the one returned has to be saved. */
export async function refreshJlr(clientId: string, refresh: string) {
  const response = await post(TOKEN, clientId, {
    grant_type: 'refresh_token',
    refresh_token: refresh,
  });
  return tokens(await json(response, t(RETRY)), refresh);
}

/** The values of a tree by their full names, like "Powertrain.FuelSystem.RelativeLevel". */
function flat(tree: unknown, name = '', values = new Map<string, unknown>()) {
  if (tree && typeof tree === 'object' && !('value' in tree))
    for (const [key, part] of Object.entries(tree))
      flat(part, name ? name + '.' + key : key, values);
  else values.set(name, tree && typeof tree === 'object' ? (tree as any).value : tree);
  return values;
}

const PLACES: Record<Wheel, string> = {
  frontLeft: 'Row1.Wheel.Left',
  frontRight: 'Row1.Wheel.Right',
  rearLeft: 'Row2.Wheel.Left',
  rearRight: 'Row2.Wheel.Right',
};

export async function jlrData(access: string, vin: string): Promise<CarData> {
  const url = API + encodeURIComponent(vin) + '/status';
  const response = await fetch(url, {
    headers: {
      Authorization: 'DPoP ' + access,
      DPoP: await proofOf(await ownKey(), 'GET', url, access),
      Accept: 'application/json',
    },
  });
  const data = await json(
    response,
    t('Araç bilgisi alınamadı. data.jlr.com’da aracı ve bütün veri türlerini seç.'),
  );
  const time = Date.parse(data?.timestamp);
  const values = flat(data?.Vehicle);
  // Text or a number. -1 stands for a value that the car doesn't know, and an electric car says 0.
  const positive = (name: string) => {
    const value = parseFloat(String(values.get(name)));
    return value > 0 ? value : NaN;
  };
  const percent = positive('Powertrain.FuelSystem.RelativeLevel');
  const fuel: CarFuel | null = time && percent <= 100 ? { level: percent / 100, time } : null;
  // Some cars send hPa and others kPa, both without saying so. No tyre has 600 kPa.
  const bar = (wheel: Wheel) => {
    const value = positive(`Chassis.Axle.${PLACES[wheel]}.Tire.Pressure`);
    return value > 600 ? value / 1000 : value / 100;
  };
  const pressures = Object.fromEntries(WHEELS.map((wheel) => [wheel, bar(wheel)])) as Record<
    Wheel,
    number
  >;
  const real = Object.values(pressures).every((value) => value >= 0.5 && value <= 6);
  const tyres: CarTyres | null = time && real ? { time, pressures } : null;
  if (!fuel && !tyres) throw new LinkError(t('Araç yakıt veya lastik basıncı bildirmiyor.'));
  return { fuel, tyres };
}
