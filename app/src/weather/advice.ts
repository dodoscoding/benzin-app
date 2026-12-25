/** Car tips from the coming days' weather. Temperatures in °C, rain in mm, snow in cm, wind in km/h. */
export type Day = { min: number; max: number; rain: number; snow: number; gusts: number };

/** The driver's last look at the tyres, and the temperature then if it was known. */
export type TyreCheck = { time: number; temperature: number | null };

export const TYRE_CHECK_DAYS = 30;
/** Tyres lose about 1 psi (0.07 bar) for every 10 °F (5.6 °C) the air cools. */
const BAR_PER_DEGREE = 0.069 / 5.6;
/** A smaller loss is within what a gauge can tell. */
const NOTABLE_DROP = 8;

/** What the tyres need, from the time and temperature of the last check. */
export function tyreAdvice(check: TyreCheck | null, temperature: number | null, now: number) {
  if (!check) return 'Lastik basıncını lastikler soğukken ölç, sonra “Lastiklere baktım”a dokun.';
  if (check.temperature !== null && temperature !== null) {
    const drop = check.temperature - temperature;
    if (drop >= NOTABLE_DROP)
      return `Hava son kontrolden beri ${Math.round(drop)}° soğudu. Basınç yaklaşık ${(drop * BAR_PER_DEGREE).toFixed(1).replace('.', ',')} bar düşmüş olabilir, lastikleri ölç.`;
  }
  const days = Math.floor((now - check.time) / 86_400_000);
  if (days >= TYRE_CHECK_DAYS) return `Lastiklere ${days} gündür bakılmadı. Basıncı ölç.`;
  return null;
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
