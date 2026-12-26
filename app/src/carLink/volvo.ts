/**
 * Volvo's Connected Vehicle API with a developer's own key and test token. The token lasts a short
 * time and neither is stored: a sign-in for every driver needs an app that Volvo has published.
 */
import { carFuel, json, LinkError, type CarFuel } from './http';
import { t } from '../i18n';

const API = 'https://api.volvocars.com/connected-vehicle/v2/vehicles';
const FAILED = 'Volvo yanıt vermedi. API anahtarını ve test token’ını kontrol et.';

export async function volvoFuel(apiKey: string, token: string): Promise<CarFuel> {
  const get = async (path: string) => {
    const response = await fetch(API + path, {
      headers: {
        'vcc-api-key': apiKey,
        Authorization: 'Bearer ' + token,
        Accept: 'application/json',
      },
    });
    return (await json(response, t(FAILED))).data;
  };
  const vin = (await get(''))?.[0]?.vin;
  if (!vin) throw new LinkError(t('Bu token ile araç bulunamadı.'));
  const amount = (await get('/' + encodeURIComponent(vin) + '/fuel'))?.fuelAmount;
  return carFuel(amount?.value, amount?.timestamp);
}
