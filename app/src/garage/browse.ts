import popular from './popular.json';
import { search } from './garage';
import { isYear } from './match';

export type ModelChoice = { make: string; model: string; year?: string };
const globalOrder = [
  'Tesla Model Y',
  'Toyota Corolla',
  'Toyota RAV4',
  'Ford F-150',
  'Honda CR-V',
  'Toyota Camry',
  'Toyota Corolla Cross',
  'Honda Civic',
  'Hyundai Tucson',
  'Kia Sportage',
  'Honda HR-V',
  'Nissan Qashqai',
  'Volkswagen Tiguan',
  'Mazda CX-5',
  'Chevrolet Equinox',
];
/** The cars most seen in Cyprus, most common first. */
export const localOrder = [
  'Mazda Demio',
  'Honda Fit',
  'Nissan Note',
  'Toyota Vitz',
  'Toyota Aqua',
  'Honda Vezel',
  'Suzuki Swift',
  'Nissan March',
  'Toyota Yaris',
  'Toyota Corolla Axio',
  'Toyota Prius',
  'Mazda 2',
  'Toyota Corolla',
  'Toyota Raize',
  'Toyota Yaris Cross',
];
const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .replace(/[^a-z0-9]/g, '');
export function browse(query: string, kktc: boolean) {
  const order = kktc ? localOrder : globalOrder;
  const ready = search(query, kktc).map((c) => ({
    name: c.name,
    id: c.id,
    year: c.year,
    choice: undefined,
  }));
  const typed = query.split(/\s+/).map(fold);
  const year = typed.find((w, i) => isYear(w, typed[i - 1]));
  const words = typed.filter((w, i) => w !== year || !isYear(w, typed[i - 1]));
  const choices = popular
    .filter((m) => !kktc || m.kktc)
    .filter((m) => !ready.some((car) => car.name === m.make + ' ' + m.model))
    .map(({ make, model }) => ({
      name: make + ' ' + model,
      id: 'model:' + make + ' ' + model,
      year: undefined,
      choice: { make, model, year },
    }))
    .filter((m) => words.every((w) => fold(m.name).includes(w)));
  const rank = (name: string) => (order.includes(name) ? order.indexOf(name) : order.length);
  return [...ready, ...choices].sort(
    (a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name),
  );
}
