/** Car tips from the coming days' weather. Temperatures in °C, rain in mm, snow in cm, wind in km/h. */
export type Day = { min: number; max: number; rain: number; snow: number; gusts: number };

export type Unit = 'bar' | 'psi';
/** Pressures in bar, front and rear. */
export type Axles = { front: number; rear: number };
export type Measurement = Axles & { time: number; temperature: number | null };
/** `label` is what the car's maker asks for, copied by the driver from the car. */
export type Tyres = { label?: Axles & { unit: Unit }; measured?: Measurement };

export const TYRE_CHECK_DAYS = 30;
const BAR_PER_PSI = 0.0689476;
/** Tyres lose about 1 psi for every 10 °F (5.6 °C) the air cools. */
const BAR_PER_DEGREE = BAR_PER_PSI / 5.6;
/** A smaller difference is within what a gauge can tell. */
const TOLERANCE = 0.1;

/**
 * A typed pressure. Cars show either bar or psi, and the two can't be confused: no tyre of a car
 * takes 10 bar or 10 psi.
 */
export function readPressure(text: string): { bar: number; unit: Unit } | null {
  const value = Number(text.trim().replace(',', '.'));
  if (value >= 1 && value <= 5) return { bar: value, unit: 'bar' };
  if (value >= 15 && value <= 75) return { bar: value * BAR_PER_PSI, unit: 'psi' };
  return null;
}

export const showPressure = (bar: number, unit: Unit) =>
  unit === 'bar'
    ? `${bar.toFixed(1).replace('.', ',')} bar`
    : `${Math.round(bar / BAR_PER_PSI)} psi`;

/**
 * What to do with the tyres today. The label's value holds for cold tyres in any weather, so the
 * temperature never changes the target, only what the tyres are likely to hold by now.
 */
export function tyreAdvice(tyres: Tyres, temperature: number | null, now: number): string[] {
  const { label, measured } = tyres;
  if (!label) return ['Önce arabanın etiketindeki ön ve arka basıncı gir.'];
  if (!measured) return ['Lastikler soğukken ölç ve ölçtüğünü gir.'];
  const change =
    measured.temperature !== null && temperature !== null
      ? (temperature - measured.temperature) * BAR_PER_DEGREE
      : 0;
  const moved = Math.abs(change) >= TOLERANCE;
  const lines = (['front', 'rear'] as const).map((axle) => {
    const name = axle === 'front' ? 'Ön' : 'Arka';
    const likely = measured[axle] + change;
    const off = likely - label[axle];
    const about = moved ? 'tahminen ' : '';
    const text = `${name}: ${about}${showPressure(likely, label.unit)}, olması gereken ${showPressure(label[axle], label.unit)}.`;
    if (Math.abs(off) <= TOLERANCE + 1e-9) return `${text} Uygun.`;
    return `${text} ${off < 0 ? 'Eksik, hava bas.' : 'Fazla, lastik soğukken indir.'}`;
  });
  if (moved)
    lines.push(
      `Ölçümden beri hava ${Math.round(Math.abs(temperature! - measured.temperature!))}° ${change < 0 ? 'soğudu' : 'ısındı'}. Yeniden ölç.`,
    );
  const days = Math.floor((now - measured.time) / 86_400_000);
  if (days >= TYRE_CHECK_DAYS) lines.push(`Son ölçümün üzerinden ${days} gün geçti. Yeniden ölç.`);
  return lines;
}

export function weatherAdvice(days: readonly Day[]): string[] {
  const tips: string[] = [];
  const any = (test: (day: Day) => boolean) => days.some(test);
  if (any((d) => d.snow > 0)) tips.push('Kar bekleniyor. Kış lastiği veya zincir hazır olsun.');
  if (any((d) => d.min <= 3))
    tips.push('Don olabilir. Cam suyu ve soğutma sıvısının donmaya dayanıklı olduğuna bak.');
  if (any((d) => d.rain >= 5))
    tips.push('Yağış bekleniyor. Lastik diş derinliğine, sileceklere ve farlara bak.');
  if (any((d) => d.max >= 32))
    tips.push('Sıcak hava geliyor. Soğutma sıvısına bak, sıcak lastiğin havasını indirme.');
  if (any((d) => d.gusts >= 60)) tips.push('Kuvvetli rüzgâr bekleniyor. Hızını düşür.');
  return tips;
}
