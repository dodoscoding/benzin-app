import type { Estimate, Warning } from 'fuel-engine';
import type { Fill } from './entries';
import { date, number } from './trips';
import { locale, t } from '../i18n';

/** The percentage in the tank. Divides first, so that a level of an exact half isn't rounded down. */
export const tankPercent = (litres: number, tankLitres: number) =>
  Math.round(Math.min(100, Math.max(0, (litres / tankLitres) * 100)));

export function fuelDate(time: number, now: number) {
  if (date(time) === date(now)) return t('Bugün');
  const d = new Date(time);
  if (d.getFullYear() !== new Date(now).getFullYear()) return date(time);
  return d.toLocaleDateString(locale(), { day: 'numeric', month: 'long' });
}

function warningText(warning: Warning) {
  if (warning.kind === 'otherCar') {
    return t(
      'Yolculuklar kilometre sayacından uzun. Başka araçla yaptıklarını Yolculuklar’da işaretle.',
    );
  }
  const { measuredConsumption } = warning;
  return measuredConsumption === null
    ? t('Depo doldurmaları arasında kayıtlı yol yok. Yakıt ve kilometre kayıtlarını kontrol et.')
    : t(
        'Depo doldurmaları arasında ölçülen tüketim {average} L/100 km, beklenenden çok farklı. Kayıtlarını kontrol et. Doğruysa girilen ortalama tüketim yanlış olabilir.',
        { average: number(measuredConsumption, 1) },
      );
}

export function fuelPageData<T extends Fill>(
  estimate: Estimate,
  fillUps: readonly T[],
  now: number,
) {
  const { fuel, consumption, lastCorrection, warnings } = estimate;
  return {
    span: fuel
      ? number(Math.round(fuel.span.lowest)) + '–' + number(Math.round(fuel.span.highest)) + ' km'
      : null,
    city: number(consumption.city, 1) + ' L/100 km',
    highway: number(consumption.highway, 1) + ' L/100 km',
    correction: lastCorrection ? fuelDate(lastCorrection.time, now) : t('Henüz yok'),
    fills: [...fillUps].sort((a, b) => b.time - a.time),
    warnings: warnings.map(warningText),
  };
}
