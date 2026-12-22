export type Reading = { time: number; km: number };
export type Fill = { time: number; litres: number; full: boolean };
export type Entry = Fill | Reading;
export type Fields = { day: string; hour: string };
export type Draft = { raw: string; fields: Fields | null } & (
  | { kind: 'fill'; full: boolean; capacity: number }
  | { kind: 'reading'; history: readonly Reading[] }
);

export function parseEntry(draft: Draft, now: number): { entry: Entry } | { error: string } {
  const { time, error } = entryTime(draft.fields, now);
  if (error) return { error };
  const raw = draft.raw.trim();
  if (draft.kind === 'fill') {
    const litres = Number(raw.replace(',', '.'));
    if (!/^\d+([.,]\d+)?$/.test(raw) || !Number.isFinite(litres) || litres <= 0)
      return { error: 'Sıfırdan büyük bir litre değeri gir.' };
    if (litres > draft.capacity) return { error: 'Yakıt miktarı depo kapasitesini aşamaz.' };
    return { entry: { time, litres, full: draft.full } };
  }
  const km = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(km))
    return { error: 'Kilometreyi negatif olmayan bir tam sayı olarak gir.' };
  for (const reading of draft.history) {
    if (reading.time === time && reading.km !== km)
      return { error: 'Bu saatte farklı bir kilometre kaydı var.' };
    if (reading.time < time && reading.km > km)
      return { error: 'Kilometre önceki kayıttan düşük olamaz.' };
    if (reading.time > time && reading.km < km)
      return { error: 'Kilometre sonraki kayıttan yüksek olamaz.' };
  }
  return { entry: { time, km } };
}

export function mask(raw: string, sep: '.' | ':') {
  const digits = raw.replace(/[^0-9]/g, '').slice(0, sep === '.' ? 8 : 4);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join(sep);
}
const pad = (n: number) => String(n).padStart(2, '0');

export function dateFields(d: Date) {
  return {
    day: [pad(d.getDate()), pad(d.getMonth() + 1), d.getFullYear()].join('.'),
    hour: [pad(d.getHours()), pad(d.getMinutes())].join(':'),
  };
}

function entryTime(fields: Fields | null, now: number) {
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
