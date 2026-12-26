import { t } from '../i18n';
import type { Axles, Wheel } from '../weather/advice';

/** A problem that can be shown to the driver as it is. */
export class LinkError extends Error {}

export async function json(response: Response, failed: string): Promise<any> {
  if (response.status === 429)
    throw new LinkError(t('Üreticinin sorgu sınırı doldu. Daha sonra tekrar dene.'));
  if (!response.ok) throw new LinkError(failed);
  return response.json();
}

export const form = (fields: Record<string, string>) =>
  Object.entries(fields)
    .map(([key, value]) => key + '=' + encodeURIComponent(value))
    .join('&');

/** The code in the address that a sign-in ended on, only if it belongs to this sign-in. */
export function loginCode(address: string, state: string): string {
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

/** The car's last reported fuel, which may be hours old: litres, or a level from 0 to 1. */
export type CarFuel = { time: number } & ({ litres: number } | { level: number });
/** Pressures in bar, with the time of the oldest of the four. */
export type CarTyres = { time: number; pressures: Record<Wheel, number>; target?: Axles };
export type CarData = { fuel: CarFuel | null; tyres: CarTyres | null };

export function carFuel(value: unknown, at: unknown): CarFuel {
  const litres = typeof value === 'string' && !value.trim() ? NaN : Number(value ?? NaN);
  const time = Date.parse(String(at));
  if (!Number.isFinite(litres) || litres < 0 || !Number.isFinite(time))
    throw new LinkError(t('Araç yakıt miktarını bildirmiyor.'));
  return { litres, time };
}
