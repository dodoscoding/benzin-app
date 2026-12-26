import { t } from '../i18n'; /** A problem that can be shown to the driver as it is. */
export class LinkError extends Error {}

export async function json(response: Response, failed: string): Promise<any> {
  if (response.status === 429)
    throw new LinkError(t('Günlük sorgu sınırı doldu. Yarın tekrar dene.'));
  if (!response.ok) throw new LinkError(failed);
  return response.json();
}

/** The car's last reported fuel, which may be hours old. */
export type CarFuel = { litres: number; time: number };

export function carFuel(value: unknown, at: unknown): CarFuel {
  const litres = typeof value === 'string' && !value.trim() ? NaN : Number(value ?? NaN);
  const time = Date.parse(String(at));
  if (!Number.isFinite(litres) || litres < 0 || !Number.isFinite(time))
    throw new LinkError(t('Araç yakıt miktarını bildirmiyor.'));
  return { litres, time };
}
