import type { BodyType, CarProblem, SavedCar } from '../db/rules';
import { decimal } from './entries';

/** The car as typed in the form. */
export type CarFields = { name: string; bodyType: BodyType; tank: string; average: string };

export const CAR_MESSAGES: Record<CarProblem, string> = {
  missingName: 'Araç adını gir.',
  invalidTank: 'Depo kapasitesi için sıfırdan büyük bir litre değeri gir.',
  invalidAverage: 'Ortalama tüketim için sıfırdan büyük bir değer gir.',
  smallerThanFillUp: 'Depo, kayıtlı bir yakıt alımından küçük olamaz.',
};

const typed = (n: number) => String(n).replace('.', ',');

export const carFields = (car: SavedCar | undefined): CarFields => ({
  name: car?.name ?? '',
  bodyType: car?.bodyType ?? 'sedan',
  tank: car ? typed(car.tankLitres) : '',
  average: car ? typed(car.averageConsumption) : '',
});

/** Amounts that can't be read become NaN, which storage refuses with a reason. */
export const typedCar = ({ name, bodyType, tank, average }: CarFields): SavedCar => ({
  name,
  bodyType,
  tankLitres: decimal(tank),
  averageConsumption: decimal(average),
});

/** The level gauge has nine positions: 0 ("Boş") to 1 ("Dolu") in steps of 1/8. Null is no choice. */
export const LEVEL_NAMES = ['Boş', '1/8', '1/4', '3/8', '1/2', '5/8', '3/4', '7/8', 'Dolu'];
const STEPS = LEVEL_NAMES.length - 1;

export const levelName = (level: number | null) =>
  level === null ? 'Seçilmedi' : LEVEL_NAMES[level * STEPS];

/** One step down or up. The first step from no choice goes to the middle. */
export const stepLevel = (level: number | null, step: -1 | 1) =>
  level === null ? 0.5 : Math.max(0, Math.min(STEPS, level * STEPS + step)) / STEPS;
