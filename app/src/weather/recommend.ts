import type { BodyType } from '../db/rules';
import { showPressure, type Axles, type Day, type Tyres, type Unit } from './advice';
import { t } from '../i18n';

/** What the app recommends today, in bar. */
export type Recommended = Axles & {
  unit: Unit;
  /** It is what cars of this kind usually need, not what the label on this car says. */
  estimated: boolean;
  /** Why it is above the value it starts from. */
  because?: string;
};

/**
 * Cold pressures that cars of a kind usually need, from the owner's manuals of about 60 versions of
 * Toyota, Honda, Mazda, Suzuki and Lexus models as listed at carscale.jp/gear/tire/pressure (read on
 * 26 December 2026). One model already differs by 0.3 bar between its tyre sizes, so these are only a
 * start until the driver copies the label.
 */
const USUAL: Record<BodyType, Axles> = {
  hatchback: { front: 2.3, rear: 2.2 },
  sedan: { front: 2.4, rear: 2.3 },
  suv: { front: 2.3, rear: 2.3 },
};
const TALL: Axles = { front: 2.4, rear: 2.4 };
const JIMNY: Axles = { front: 1.6, rear: 1.8 };

/** Minivans and kei cars, whatever body type stands for them in the app. */
const isTall =
  /\b(noah|voxy|alphard|vellfire|sienta|freed|serena|hustler|spacia|wagon r)\b/i;
/** Their pressure depends on the load or the battery, too much for a guess. */
const isUnusual =
  /\b(hilux|l200|ranger|navara|f-?150|silverado|tacoma|ram|hiace|caravan|transit|leaf|ioniq|ev6|id\.? ?\d|atto|dolphin|seal|seagull|tesla)\b/i;

/** The usual pressures for a car, or null where no guess is safe. `names` is all it is known as. */
export function usualPressures(names: string, bodyType: BodyType): Axles | null {
  if (/\bjimny\b/i.test(names)) return JIMNY;
  if (isUnusual.test(names)) return null;
  return isTall.test(names) ? TALL : USUAL[bodyType];
}

/** Tyres lose about 0.1 bar when it gets 10° colder. */
const EXTRA = 0.1;
/** From here on down a night counts as cold. */
const COLD_NIGHT = 10;
/** How much colder than now it must get to be worth a tenth of a bar. */
const DROP = 5;

/**
 * The pressures for cold tyres today. The label, or else the usual value, holds in any weather. What
 * the weather adds is what the tyres will lose in the cold nights ahead, and never more than a gauge
 * can just tell. Heat takes nothing off: a warm tyre must not be let down.
 */
export function recommend(
  { label, measured }: Tyres,
  usual: Axles | null,
  weather: { temperature: number; days: readonly Day[] } | undefined,
  now: number,
): Recommended | null {
  const base = label ?? usual;
  if (!base) return null;
  const unit = measured?.unit ?? label?.unit ?? 'bar';
  let because: string | undefined;
  const pressure = showPressure(EXTRA, unit);
  if (weather) {
    const coldest = Math.min(...weather.days.map((day) => day.min));
    if (coldest <= COLD_NIGHT && weather.temperature - coldest >= DROP)
      because = t('Önümüzdeki günlerde hava {degrees}°’ye düşecek, bu yüzden {pressure} eklendi.', {
        degrees: Math.round(coldest),
        pressure,
      });
  } else if ([11, 0, 1].includes(new Date(now).getMonth()))
    because = t('Kış ayında soğuk hava basıncı düşürür, bu yüzden {pressure} eklendi.', {
      pressure,
    });
  const extra = because ? EXTRA : 0;
  return {
    front: base.front + extra,
    rear: base.rear + extra,
    unit,
    estimated: !label,
    because,
  };
}
