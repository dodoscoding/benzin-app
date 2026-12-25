import type { Reading } from './model';

export function decimal(raw: string) {
  const value = raw.trim();
  return /^\d+([.,]\d+)?$/.test(value) ? Number(value.replace(',', '.')) : NaN;
}

export function levelError(raw: string) {
  const value = decimal(raw);
  return value >= 0 && value <= 100 ? '' : 'Yakıt seviyesini %0 ile %100 arasında gir.';
}

export function fillError(litres: number, capacity: number) {
  if (!(litres > 0)) return 'Sıfırdan büyük bir litre değeri gir.';
  if (litres > capacity) return 'Yakıt miktarı depo kapasitesini aşamaz.';
  return '';
}

export function readingError(km: number, time: number, history: Reading[]) {
  if (!Number.isSafeInteger(km) || km < 0)
    return 'Kilometreyi negatif olmayan bir tam sayı olarak gir.';
  for (const reading of history) {
    if (reading.time <= time && reading.km > km) return 'Kilometre önceki kayıttan düşük olamaz.';
    if (reading.time >= time && reading.km < km) return 'Kilometre sonraki kayıttan yüksek olamaz.';
  }
  return '';
}

const pad = (n: number) => String(n).padStart(2, '0');

export function dateFields(d: Date) {
  return {
    day: [pad(d.getDate()), pad(d.getMonth() + 1), d.getFullYear()].join('.'),
    hour: [pad(d.getHours()), pad(d.getMinutes())].join(':'),
  };
}

export function entryTime(fields: ReturnType<typeof dateFields> | null, now: number) {
  if (!fields) return { time: now, error: '' };
  const [day, month, year] = fields.day.split('.').map(Number);
  const [hour, minute] = fields.hour.split(':').map(Number);
  const value = new Date(year, month - 1, day, hour, minute);
  const formatted = dateFields(value);
  if (
    !Number.isFinite(value.getTime()) ||
    formatted.day !== fields.day ||
    formatted.hour !== fields.hour
  ) {
    return { time: NaN, error: 'Geçerli bir tarih (GG.AA.YYYY) ve saat (SS:DD) gir.' };
  }
  const time = value.getTime();
  return { time, error: time > now ? 'Gelecekte bir tarih seçemezsin.' : '' };
}
