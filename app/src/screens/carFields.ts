import type { BodyType, CarProblem, SavedCar } from '../db/rules';
import { decimal } from './entries';
import { type Text, decimalSign } from '../i18n';

/** The car as typed in the form. */
export type CarFields = { name: string; bodyType: BodyType; tank: string; average: string };

export const CAR_MESSAGES: Record<CarProblem, Text> = {
  missingName: 'Araç adını gir.',
  invalidTank: 'Depo kapasitesi için sıfırdan büyük bir litre değeri gir.',
  invalidAverage: 'Ortalama tüketim için sıfırdan büyük bir değer gir.',
  smallerThanFillUp: 'Depo, kayıtlı bir yakıt alımından küçük olamaz.',
};

export const carFields = (car: SavedCar | undefined): CarFields => ({
  name: car?.name ?? '',
  bodyType: car?.bodyType ?? 'sedan',
  tank: car ? decimalSign(car.tankLitres) : '',
  average: car ? decimalSign(car.averageConsumption) : '',
});

/** Amounts that can't be read become NaN, which storage refuses with a reason. */
export const typedCar = ({ name, bodyType, tank, average }: CarFields): SavedCar => ({
  name,
  bodyType,
  tankLitres: decimal(tank),
  averageConsumption: decimal(average),
});
