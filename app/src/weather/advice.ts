import {
  decimalSign,
  t,
  type Text,
} from '../i18n'; /** Car tips from the coming days' weather. Temperatures in °C, rain in mm, snow in cm, wind in km/h. */
export type Day = { min: number; max: number; rain: number; snow: number; gusts: number };

export type Unit = 'bar' | 'psi' | 'kPa';
/** Pressures in bar, front and rear. */
export type Axles = { front: number; rear: number };
export const WHEELS = ['frontLeft', 'frontRight', 'rearLeft', 'rearRight'] as const;
export type Wheel = (typeof WHEELS)[number];
export const WHEEL_NAMES: Record<Wheel, Text> = {
  frontLeft: 'sol ön',
  frontRight: 'sağ ön',
  rearLeft: 'sol arka',
  rearRight: 'sağ arka',
};
export const axleOf = (wheel: Wheel): keyof Axles =>
  wheel === 'frontLeft' || wheel === 'frontRight' ? 'front' : 'rear';
/** Pressures in bar, one for each wheel. */
export type Measurement = Record<Wheel, number> & {
  unit: Unit;
  time: number;
  temperature: number | null;
  /** Reported by the car itself, not typed. */
  fromCar?: boolean;
  /** Reported by the sensors on the valves. */
  fromSensors?: boolean;
};
/** `label` is what the car's maker asks for, copied by the driver from the car, or the car's own target. */
export type Tyres = { label?: Axles & { unit: Unit; fromCar?: boolean }; measured?: Measurement };

/** Before 26 December 2026 a measurement had one value for each axle and the label's unit. */
type PerAxle = Axles & { time: number; temperature: number | null };

export function upgradeTyres(saved: {
  label?: Tyres['label'];
  measured?: Measurement | PerAxle;
}): Tyres {
  const { label, measured } = saved;
  if (!measured || !('front' in measured)) return saved as Tyres;
  const { front, rear, time, temperature } = measured;
  return {
    label,
    measured: {
      frontLeft: front,
      frontRight: front,
      rearLeft: rear,
      rearRight: rear,
      unit: label?.unit ?? 'bar',
      time,
      temperature,
    },
  };
}

export const TYRE_CHECK_DAYS = 30;
const BAR: Record<Unit, number> = { bar: 1, psi: 0.0689476, kPa: 0.01 };
/** Tyres lose about 1 psi for every 10 °F (5.6 °C) the air cools. */
const BAR_PER_DEGREE = BAR.psi / 5.6;
/** A smaller difference is within what a gauge can tell. */
const TOLERANCE = 0.1;
const ESTIMATE_TOLERANCE = 0.2;

/**
 * A typed pressure. Cars show bar, psi or kPa, and these can't be confused: no tyre of a car takes
 * 10 bar, 10 psi or 90 kPa.
 */
export function readPressure(text: string): { bar: number; unit: Unit } | null {
  const value = Number(text.trim().replace(',', '.'));
  const unit =
    value >= 1 && value <= 5
      ? 'bar'
      : value >= 15 && value <= 75
        ? 'psi'
        : value >= 100 && value <= 500
          ? 'kPa'
          : null;
  return unit && { bar: value * BAR[unit], unit };
}

/** All typed pressures in bar, or null unless every one is there and in the same unit. */
export function readPressures<Key extends string>(
  texts: Record<Key, string>,
): { bars: Record<Key, number>; unit: Unit } | null {
  const bars = {} as Record<Key, number>;
  let unit: Unit | undefined;
  for (const key of Object.keys(texts) as Key[]) {
    const read = readPressure(texts[key]);
    if (!read || (unit && read.unit !== unit)) return null;
    unit = read.unit;
    bars[key] = read.bar;
  }
  return unit ? { bars, unit } : null;
}

/** The number alone, as it is typed. */
export const pressureNumber = (bar: number, unit: Unit) =>
  unit === 'bar' ? decimalSign(bar.toFixed(1)) : String(Math.round(bar / BAR[unit]));

export const showPressure = (bar: number, unit: Unit) => `${pressureNumber(bar, unit)} ${unit}`;

export type WheelState = 'ok' | 'low' | 'high';

/** What the wheels are compared with. An estimate is only for a difference no version explains. */
type Target = Axles & { estimated: boolean };

/** How each measured wheel compares with the target, or null while one of the two is missing. */
export function wheelStates(
  measured: Measurement | undefined,
  target: Target | null,
): Record<Wheel, WheelState> | null {
  if (!target || !measured) return null;
  const tolerance = target.estimated ? ESTIMATE_TOLERANCE : TOLERANCE;
  const state = (wheel: Wheel): WheelState => {
    const off = measured[wheel] - target[axleOf(wheel)];
    return Math.abs(off) <= tolerance + 1e-9 ? 'ok' : off < 0 ? 'low' : 'high';
  };
  return {
    frontLeft: state('frontLeft'),
    frontRight: state('frontRight'),
    rearLeft: state('rearLeft'),
    rearRight: state('rearRight'),
  };
}

function named(wheels: Wheel[]) {
  if (wheels.length === WHEELS.length) return t('Dört lastiğin');
  const names = wheels.map((wheel) => t(WHEEL_NAMES[wheel]));
  const text =
    names.length > 1
      ? t('{list} ve {last}', { list: names.slice(0, -1).join(', '), last: names.at(-1)! })
      : names[0]!;
  return t(names.length > 1 ? '{wheels} lastiğin|çoğul' : '{wheels} lastiğin', {
    wheels: text[0]!.toUpperCase() + text.slice(1),
  });
}

/**
 * What to do with the tyres today, compared with the recommended pressures.
 */
export function tyreAdvice(
  measured: Measurement | undefined,
  target: Target | null,
  temperature: number | null,
  now: number,
): { title: string; alert: boolean; notes: string[] } {
  if (!measured)
    return {
      title: t('Henüz ölçüm yok'),
      alert: false,
      notes: [t('Lastikler soğukken ölç, dört tekerin değerini gir.')],
    };
  const states = wheelStates(measured, target);
  const seems = target?.estimated;
  const notes: string[] = [];
  let title = t('Ölçümün kayıtlı');
  let alert = false;
  if (!states) notes.push(t('Uygun olup olmadığını görmek için etiketteki basıncı gir.'));
  else {
    const low = WHEELS.filter((wheel) => states[wheel] === 'low');
    const high = WHEELS.filter((wheel) => states[wheel] === 'high');
    alert = low.length + high.length > 0;
    if (low.length)
      title = t(seems ? '{tyres} havası eksik görünüyor' : '{tyres} havası eksik', {
        tyres: named(low),
      });
    else if (high.length)
      title = t(seems ? '{tyres} havası fazla görünüyor' : '{tyres} havası fazla', {
        tyres: named(high),
      });
    else title = t(seems ? 'Lastik basınçların uygun görünüyor' : 'Lastik basınçların uygun');
    if (alert && target?.estimated)
      notes.push(t('Hava basmadan veya indirmeden önce etikete bak.'));
    else if (low.length) notes.push(t('Önerilen basınca kadar hava bas.'));
    if (low.length && high.length) notes.push(t('{tyres} havası fazla.', { tyres: named(high) }));
    if (high.length) notes.push(t('Fazla havayı lastik soğukken indir.'));
  }
  const cooled =
    measured.temperature !== null && temperature !== null ? temperature - measured.temperature : 0;
  const change = cooled * BAR_PER_DEGREE;
  if (Math.abs(change) >= TOLERANCE) {
    notes.push(
      t(
        change < 0
          ? 'Ölçümden beri hava {degrees}° soğudu, basınç yaklaşık {pressure} düşmüş olabilir. Yeniden ölç.'
          : 'Ölçümden beri hava {degrees}° ısındı, basınç yaklaşık {pressure} artmış olabilir. Yeniden ölç.',
        {
          degrees: Math.round(Math.abs(cooled)),
          pressure: showPressure(Math.abs(change), measured.unit),
        },
      ),
    );
  }
  const days = Math.floor((now - measured.time) / 86_400_000);
  if (days >= TYRE_CHECK_DAYS)
    notes.push(t('Son ölçümün üzerinden {n} gün geçti. Yeniden ölç.', { n: days }));
  return { title, alert, notes };
}

export function weatherAdvice(days: readonly Day[]): string[] {
  const tips: string[] = [];
  const any = (test: (day: Day) => boolean) => days.some(test);
  if (any((d) => d.snow > 0)) tips.push(t('Kar bekleniyor. Kış lastiği veya zincir hazır olsun.'));
  if (any((d) => d.min <= 3))
    tips.push(t('Don olabilir. Cam suyu ve soğutma sıvısının donmaya dayanıklı olduğuna bak.'));
  if (any((d) => d.rain >= 5))
    tips.push(t('Yağış bekleniyor. Lastik diş derinliğine, sileceklere ve farlara bak.'));
  if (any((d) => d.max >= 32))
    tips.push(t('Sıcak hava geliyor. Soğutma sıvısına bak, sıcak lastiğin havasını indirme.'));
  if (any((d) => d.gusts >= 60)) tips.push(t('Kuvvetli rüzgâr bekleniyor. Hızını düşür.'));
  return tips;
}
