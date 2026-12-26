import { t } from '../i18n';
/**
 * Smartcar, which reaches many makers with one account. The owner opens it on
 * dashboard.smartcar.com, links the car there and enters the application's client ID and secret
 * here. Smartcar wants the secret on a server, so this is for an owner's own trial: an app for
 * others needs one shared account behind a server.
 */
import type { Wheel } from '../weather/advice';
import { json, LinkError, type CarData, type CarFuel, type CarTyres } from './http';

const TOKEN = 'https://iam.smartcar.com/oauth2/token';
const API = 'https://vehicle.api.smartcar.com/v3/';

export type SmartcarKeys = { clientId: string; secret: string };
export type SmartcarCar = { vehicle: string; user: string; name: string };

async function signIn({ clientId, secret }: SmartcarKeys) {
  const response = await fetch(TOKEN, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body:
      'grant_type=client_credentials&client_id=' +
      encodeURIComponent(clientId) +
      '&client_secret=' +
      encodeURIComponent(secret),
  });
  const refused = t('Client ID ve Client Secret kabul edilmedi.');
  const token = (await json(response, refused)).access_token;
  if (!token) throw new LinkError(refused);
  return async (path: string, user?: string) => {
    const answer = await fetch(API + path, {
      headers: {
        Authorization: 'Bearer ' + token,
        Accept: 'application/json',
        ...(user && { 'sc-user-id': user }),
      },
    });
    return (await json(answer, t('Smartcar araç bilgisini vermedi.'))).data;
  };
}

/** The real cars linked to the owner's application. */
export async function smartcarCars(keys: SmartcarKeys): Promise<SmartcarCar[]> {
  const get = await signIn(keys);
  const links = await get('connections');
  return (Array.isArray(links) ? links : [])
    .map(({ attributes, relationships }) => ({
      vehicle: String(relationships?.vehicle?.data?.id ?? ''),
      user: String(relationships?.user?.data?.id ?? attributes?.user?.id ?? ''),
      name: [attributes?.vehicle?.make, attributes?.vehicle?.model, attributes?.vehicle?.year]
        .filter(Boolean)
        .join(' '),
    }))
    .filter((car) => car.vehicle && car.user);
}

type Signal = { body: any; time: number } | null;

function fuelOf(level: Signal, amount: Signal): CarFuel | null {
  const percent = Number(level?.body.value ?? NaN);
  if (level && percent > 0 && percent <= 100) return { level: percent / 100, time: level.time };
  const litres = Number(amount?.body.value ?? NaN);
  return amount && amount.body.unit === 'liters' && litres > 0
    ? { litres, time: amount.time }
    : null;
}

const IN_BAR: Record<string, number> = { kpa: 100, psi: 14.5038, bar: 1 };

function tyresOf(found: Signal): CarTyres | null {
  if (!found) return null;
  const values: any[] = Array.isArray(found.body.values) ? found.body.values : [];
  const pressure = (row: number, column: number) =>
    Number(values.find((one) => one.row === row && one.column === column)?.tirePressure ?? NaN) /
    (IN_BAR[String(found.body.unit).toLowerCase()] ?? NaN);
  const pressures: Record<Wheel, number> = {
    frontLeft: pressure(0, 0),
    frontRight: pressure(0, 1),
    rearLeft: pressure(1, 0),
    rearRight: pressure(1, 1),
  };
  const real = Object.values(pressures).every((bar) => bar >= 0.5 && bar <= 6);
  return real ? { time: found.time, pressures } : null;
}

export async function smartcarData(
  keys: SmartcarKeys,
  { vehicle, user }: { vehicle: string; user: string },
): Promise<CarData> {
  const get = await signIn(keys);
  // One by one, because the list comes in pages and a plan or car may lack some of them.
  const [level, amount, wheels] = await Promise.all(
    [
      'internalcombustionengine-fuellevel',
      'internalcombustionengine-amountremaining',
      'wheel-tires',
    ].map(async (code): Promise<Signal> => {
      const found = await get(
        'vehicles/' + encodeURIComponent(vehicle) + '/signals/' + code,
        user,
      ).catch(() => null);
      const time = Date.parse(found?.meta?.oemUpdatedAt);
      return found?.attributes?.body && time ? { body: found.attributes.body, time } : null;
    }),
  );
  const data = { fuel: fuelOf(level!, amount!), tyres: tyresOf(wheels!) };
  if (!data.fuel && !data.tyres)
    throw new LinkError(
      t(
        'Smartcar bu araç için yakıt veya lastik basıncı vermedi. Planında veya araçta olmayabilir.',
      ),
    );
  return data;
}
