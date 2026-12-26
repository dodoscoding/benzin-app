import { describe, expect, it } from 'vitest';
import { enginesOf } from './carFinder';
import {
  answers,
  changesChoice,
  emptySetup,
  rangeKm,
  readyToSave,
  setupReducer,
  type Action,
  type Setup,
} from './setup';

const after = (...actions: Action[]) => actions.reduce(setupReducer, emptySetup);
const then = (state: Setup, ...actions: Action[]) => actions.reduce(setupReducer, state);
const vitz: Action = { type: 'model', model: 'Toyota Vitz' };
const in2018: Action = { type: 'year', year: 2018 };
const engine = (at: number): Action => ({
  type: 'engine',
  engine: enginesOf('Toyota Vitz', 2018)[at],
});
const unknown: Action = { type: 'engine', engine: 'unknown' };
const back: Action = { type: 'back' };

describe('steps', () => {
  it('asks one thing after the other', () => {
    expect(emptySetup.step).toBe(1);
    expect(after(vitz).step).toBe(2);
    expect(after(vitz, in2018).step).toBe(3);
    expect(after(vitz, in2018, engine(0)).step).toBe(4);
    expect(after(vitz, in2018, engine(0), { type: 'next' }).step).toBe(5);
  });

  it('skips the engine where there is no fuel data, also on the way back', () => {
    const aqua = after({ type: 'model', model: 'Toyota Aqua' }, in2018);
    expect(aqua.step).toBe(4);
    expect(then(aqua, back).step).toBe(2);
  });

  it('goes back one step at a time', () => {
    let state = after(vitz, in2018, engine(0), { type: 'next' });
    for (const step of [4, 3, 2, 1, 1]) {
      state = then(state, back);
      expect(state.step).toBe(step);
    }
  });

  it('goes straight to the last step for a car that isn’t found, and back to the first', () => {
    const state = after({ type: 'manual' });
    expect(state.step).toBe(5);
    expect(then(state, back).step).toBe(1);
  });
});

describe('answers', () => {
  it('fills in what the engine says', () => {
    expect(answers(after(vitz, in2018, engine(0)))).toMatchObject({
      name: 'Toyota Vitz',
      bodyType: 'hatchback',
      tank: '42',
      average: '6,4',
    });
    expect(answers(after(vitz, in2018, engine(5)))).toMatchObject({
      bodyType: 'sedan',
      tank: '43',
      average: '6,7',
    });
  });

  it('fills in the typical values for an unknown engine', () => {
    expect(answers(after(vitz, in2018, unknown))).toMatchObject({ tank: '42', average: '6,4' });
  });

  it('keeps every answer on the way back, also when the same is chosen again', () => {
    const done = after(vitz, in2018, engine(1), { type: 'next' }, { type: 'tank', text: '40' });
    const again = then(done, back, back, back, back, vitz, in2018, engine(1), { type: 'next' });
    expect(answers(again)).toEqual(answers(done));
  });

  it('clears year, engine and fuel for another model', () => {
    const state = after(vitz, in2018, engine(0), back, back, back, {
      type: 'model',
      model: 'Mazda Demio',
    });
    expect(state.year).toBeUndefined();
    expect(state.engine).toBeUndefined();
    expect(answers(state)).toMatchObject({ name: 'Mazda Demio', tank: '', average: '' });
  });

  it('clears engine and fuel for another year, and a chosen older photo', () => {
    const state = after(vitz, { type: 'year', year: 2010 }, unknown, { type: 'older', use: true });
    const other = then(state, back, back, { type: 'year', year: 2011 });
    expect(other.engine).toBeUndefined();
    expect(other.older).toBe(false);
    expect(answers(other)).toMatchObject({ tank: '', average: '' });
  });

  it('keeps a name the driver typed', () => {
    const named = after(vitz, { type: 'name', text: 'Kara Şimşek' });
    expect(answers(then(named, back, { type: 'model', model: 'Honda Fit' })).name).toBe(
      'Kara Şimşek',
    );
    expect(answers(then(named, back, { type: 'manual' })).name).toBe('Kara Şimşek');
  });

  it('lets a cleared name stay empty until another model is chosen', () => {
    const emptied = after(vitz, { type: 'name', text: '' });
    expect(answers(emptied).name).toBe('');
    expect(answers(then(emptied, { type: 'model', model: 'Honda Fit' })).name).toBe('Honda Fit');
  });

  it('keeps a body type the driver chose while the model stays', () => {
    const state = after(vitz, in2018, engine(0), { type: 'body', bodyType: 'suv' }, back);
    expect(answers(then(state, engine(4))).bodyType).toBe('suv');
    expect(answers(then(state, back, back, { type: 'model', model: 'Toyota RAV4' })).bodyType).toBe(
      'suv',
    );
    expect(
      answers(then(state, back, back, { type: 'model', model: 'Toyota Corolla' })).bodyType,
    ).toBe('sedan');
  });

  it('keeps the model’s answers apart from those of a car that isn’t found', () => {
    const chosen = after(vitz, in2018, engine(0), back, back, back);
    const manual = then(chosen, { type: 'manual' }, { type: 'tank', text: '50' });
    expect(answers(manual)).toMatchObject({ name: '', tank: '50', average: '' });
    const again = then(manual, back, vitz, in2018, engine(0));
    expect(answers(again)).toMatchObject({ tank: '42', average: '6,4' });
    expect(answers(then(again, back, back, back, { type: 'manual' })).tank).toBe('50');
  });
});

describe('rows that share a label', () => {
  it('fills in the other row’s values', () => {
    const rows = enginesOf('Nissan Almera', 2001).filter(
      (e) => e.label === 'NISSAN Almera / Pulsar 3 Doors 1.5L 16V 5MT FWD (90 HP)',
    );
    expect(rows.map((e) => e.tank).sort()).toEqual([50, 60]);
    const [first, second] = rows;
    const almera: Action = { type: 'model', model: 'Nissan Almera' };
    const chosen = after(almera, { type: 'year', year: 2001 }, { type: 'engine', engine: first });
    const other = then(chosen, back, { type: 'engine', engine: second });
    expect(answers(other).tank).toBe(String(second.tank));
  });
});

describe('a changed choice', () => {
  const done = after(vitz, in2018, engine(0));

  it('is another model, year or engine than the one chosen', () => {
    expect(changesChoice(emptySetup, vitz)).toBe(true);
    expect(changesChoice(done, vitz)).toBe(false);
    expect(changesChoice(done, { type: 'model', model: 'Honda Fit' })).toBe(true);
    expect(changesChoice(done, in2018)).toBe(false);
    expect(changesChoice(done, { type: 'year', year: 2017 })).toBe(true);
    expect(changesChoice(done, engine(0))).toBe(false);
    expect(changesChoice(done, engine(1))).toBe(true);
    expect(changesChoice(done, unknown)).toBe(true);
    expect(changesChoice(then(done, unknown), unknown)).toBe(false);
  });

  it('is another colour, however it is written', () => {
    expect(changesChoice(done, { type: 'colour', color: '#123456' })).toBe(true);
    const blue = then(done, { type: 'colour', color: '#abcdef' });
    expect(changesChoice(blue, { type: 'colour', color: '#ABCDEF' })).toBe(false);
  });

  it('is another body type than the one shown, also when that one is guessed', () => {
    expect(changesChoice(done, { type: 'body', bodyType: 'hatchback' })).toBe(false);
    expect(changesChoice(done, { type: 'body', bodyType: 'suv' })).toBe(true);
    const manual = after({ type: 'manual' });
    expect(changesChoice(manual, { type: 'body', bodyType: 'sedan' })).toBe(false);
  });

  it('is taking the older photo, or leaving it', () => {
    expect(changesChoice(done, { type: 'older', use: true })).toBe(true);
    expect(changesChoice(done, { type: 'older', use: false })).toBe(false);
  });

  it('is never made by moving on, typing or the level, which ticks by itself', () => {
    const silent: Action[] = [
      { type: 'manual' },
      { type: 'next' },
      back,
      { type: 'name', text: 'Egea' },
      { type: 'tank', text: '50' },
      { type: 'average', text: '7' },
      { type: 'level', level: 0.5 },
    ];
    for (const action of silent) expect(changesChoice(done, action)).toBe(false);
  });
});

describe('saving', () => {
  it('needs a name, a tank and a consumption', () => {
    expect(readyToSave(after({ type: 'manual' }))).toBe(false);
    const typed = after(
      { type: 'manual' },
      { type: 'name', text: 'Egea' },
      { type: 'tank', text: '50' },
    );
    expect(readyToSave(typed)).toBe(false);
    expect(readyToSave(then(typed, { type: 'average', text: '7,2' }))).toBe(true);
    expect(readyToSave(then(typed, { type: 'average', text: '0' }))).toBe(false);
    expect(readyToSave(after(vitz, in2018, engine(0), { type: 'next' }))).toBe(true);
  });

  it('needs no fuel level', () => {
    expect(after(vitz).level).toBeNull();
  });
});

describe('range line', () => {
  it('is there once the level is set', () => {
    const full = after(vitz, in2018, engine(0));
    expect(rangeKm(full)).toBeNull();
    expect(rangeKm(then(full, { type: 'level', level: 0.5 }))).toBe(330);
    expect(rangeKm(then(full, { type: 'level', level: 0 }))).toBe(0);
    expect(rangeKm(then(full, { type: 'level', level: 0.5 }, { type: 'tank', text: '' }))).toBe(
      null,
    );
  });
});
