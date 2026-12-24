import { describe, expect, it } from 'vitest';
import { exampleWidget, growFrom } from './widgetExample';

const now = new Date(2026, 11, 24, 8, 46).getTime();

describe('the example widget', () => {
  it('shows about 470 km and %68 of the example car, as the real widget words it', () => {
    expect(exampleWidget(now)).toMatchObject({
      name: 'C 200',
      range: '~470',
      percent: '%68',
      level: 0.68,
      low: false,
      updated: 'Güncelleme 08:46',
      label: 'C 200, tahmini menzil yaklaşık 470 km, depo yüzde 68 dolu, güncelleme 08:46',
    });
  });

  it('says on the main screen what that screen shows', () => {
    expect(exampleWidget(now).screenLabel).toBe(
      'C 200, tahmini menzil yaklaşık 470 km, depo yüzde 68 dolu, 34,0 litre',
    );
  });
});

describe('growing into the main screen', () => {
  it('starts exactly over the widget', () => {
    const screen = { width: 300, height: 400 };
    const widget = { x: 20, y: 20, width: 260, height: 160 };
    // Scaling keeps the middle in place: (150, 200) moves up to the widget's (150, 100).
    expect(growFrom(widget, screen)).toEqual({
      translateX: 0,
      translateY: -100,
      scaleX: 260 / 300,
      scaleY: 0.4,
    });
  });
});
