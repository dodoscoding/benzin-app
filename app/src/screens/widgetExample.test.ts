import { describe, expect, it } from 'vitest';
import { exampleWidget, flightFrom } from './widgetExample';

const now = new Date(2026, 11, 24, 8, 46).getTime();
const car = {
  name: 'Kara Şimşek',
  bodyType: 'sedan',
  tankLitres: 50,
  averageConsumption: 7.2,
} as const;

describe('the example widget', () => {
  it('shows the driver’s car with a full tank, as the real widget words it', () => {
    expect(exampleWidget(car, now)).toMatchObject({
      name: 'Kara Şimşek',
      range: '~690',
      percent: '%100',
      level: 1,
      low: false,
      updated: 'Güncelleme 08:46',
      label: 'Kara Şimşek, tahmini menzil yaklaşık 690 km, depo yüzde 100 dolu, güncelleme 08:46',
    });
  });

  it('works for any saved tank', () => {
    expect(exampleWidget({ ...car, tankLitres: 80, averageConsumption: 6 }, now).range).toBe(
      '~1.330',
    );
  });
});

describe('the flight into the widget', () => {
  it('starts exactly over the place on the road', () => {
    // Middles: (120, 340) on the road, (250, 120) in the widget.
    const road = { x: 20, y: 310, width: 200, height: 60 };
    const widget = { x: 200, y: 100, width: 100, height: 40 };
    expect(flightFrom(road, widget)).toEqual({ translateX: -130, translateY: 220, scale: 1.5 });
  });

  it('is not made from or to a place that was not measured', () => {
    const place = { x: 0, y: 0, width: 100, height: 40 };
    const nothing = { x: 0, y: 0, width: 0, height: 0 };
    expect(flightFrom(nothing, place)).toBeUndefined();
    expect(flightFrom(place, nothing)).toBeUndefined();
  });
});
