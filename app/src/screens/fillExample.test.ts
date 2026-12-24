import { describe, expect, it } from 'vitest';
import { fillState, fillTicks, litresAfter } from './fillExample';
import { tankDisplay } from './main';

describe('filling the example tank', () => {
  it('starts at 14 L, estimated, with about 190 km', () => {
    expect(fillState(14)).toEqual({
      full: false,
      added: '0,0 L',
      left: '14,0 L kaldı',
      empty: '36,0 L boş',
      level: 'Seviye tahmini',
      km: 190,
    });
    expect(tankDisplay(14, 50, true).percent).toBe('~%28');
    expect(tankDisplay(14, 50, true).label).toBe('Depo yaklaşık yüzde 28 dolu, 14,0 litre');
  });

  it('fills by the time the button is held', () => {
    expect(litresAfter(14, 0)).toBe(14);
    expect(litresAfter(14, 1000)).toBe(29);
    expect(litresAfter(29, 200)).toBe(32);
  });

  it('stops at full', () => {
    expect(litresAfter(14, 10_000)).toBe(50);
    expect(litresAfter(50, 1000)).toBe(50);
  });

  it('is estimated until the tank is full, then exact', () => {
    expect(fillState(49.9)).toMatchObject({
      full: false,
      level: 'Seviye tahmini',
    });
    expect(fillState(50)).toEqual({
      full: true,
      added: '36,0 L',
      left: '50,0 L kaldı',
      empty: '0,0 L boş',
      level: 'Seviye kesin',
      km: 690,
    });
    expect(tankDisplay(50, 50, false).percent).toBe('%100');
  });
});

describe('the ticks while filling', () => {
  it('get stronger in three steps, and full is a success', () => {
    expect(fillTicks(14, 50)).toEqual([
      ...Array(4).fill('light'),
      ...Array(5).fill('medium'),
      ...Array(5).fill('strong'),
      'full',
    ]);
  });

  it('depend on the litres only, however they were poured', () => {
    const small: string[] = [];
    for (let l = 14; l < 50; l += 0.75) small.push(...fillTicks(l, Math.min(50, l + 0.75)));
    expect(small).toEqual(fillTicks(14, 50));
  });

  it('play nothing more once full', () => {
    expect(fillTicks(50, 50)).toEqual([]);
  });
});
