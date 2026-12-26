/**
 * Škoda, with the personal API key that an owner creates in the MyŠkoda app. Documented at
 * public.api.connect.skoda-auto.cz/docs. It gives the fuel level and no tyre pressures.
 */
import { t } from '../i18n';
import { json, LinkError, type CarData } from './http';

const API = 'https://public.api.connect.skoda-auto.cz/api/v1/vehicles/';

/** The first object with this name, wherever the answer holds it: its place isn't documented. */
function find(data: unknown, name: string): any {
  if (!data || typeof data !== 'object') return undefined;
  if (name in data) return (data as any)[name];
  for (const value of Object.values(data)) {
    const found = find(value, name);
    if (found) return found;
  }
}

export async function skodaData(apiKey: string, vin: string): Promise<CarData> {
  const response = await fetch(API + encodeURIComponent(vin), {
    headers: { 'X-API-Key': apiKey, Accept: 'application/json' },
  });
  const status = find(
    await json(
      response,
      t('Škoda yanıt vermedi. API anahtarını ve şasi numarasını kontrol et.'),
    ),
    'fuelStatus',
  );
  // A plug-in hybrid has two engines, of which one burns fuel.
  const engine = [status?.primaryEngineRange, status?.secondaryEngineRange].find(
    (range) => range && !/electric/i.test(String(range.engineType)),
  );
  const percent = Number(engine?.currentFuelLevelInPercent ?? NaN);
  const time = Date.parse(status?.carCapturedTimestamp);
  if (!(percent > 0 && percent <= 100) || !time)
    throw new LinkError(t('Araç yakıt miktarını bildirmiyor.'));
  return { fuel: { level: percent / 100, time }, tyres: null };
}
