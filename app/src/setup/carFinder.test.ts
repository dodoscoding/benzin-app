import { describe, expect, it } from 'vitest';
import { bodyGuess, enginesOf, findModels, pictureFor, typicalValues, yearsOf } from './carFinder';

const names = (query: string) => findModels(query).map((m) => m.name);

describe('search', () => {
  it('finds a model, not a trim or an engine', () => {
    // The CrossGolf is in the fuel list as a model of its own.
    expect(names('vw golf')).toEqual(['Volkswagen Golf', 'Volkswagen CrossGolf']);
    expect(names('Golf')).toContain('Volkswagen Golf');
  });

  it('takes Turkish letters', () => {
    expect(names('TOYOTA VİTZ')).toEqual(['Toyota Vitz']);
    expect(names('toyota vıtz')).toEqual(['Toyota Vitz']);
  });

  it('finds a car by either of its two names and says which car it is', () => {
    expect(findModels('yaris')).toContainEqual({ name: 'Toyota Vitz', same: 'Toyota Yaris' });
    expect(names('yaris')).toContain('Toyota Yaris');
    expect(findModels('demio')).toEqual([{ name: 'Mazda Demio', same: 'Mazda 2' }]);
  });

  it('offers no electric car', () => {
    expect(names('tesla')).toEqual([]);
    expect(names('nissan leaf')).toEqual([]);
  });

  it('lists a model once, also when only the fuel list knows it', () => {
    expect(names('bmw 3')).toEqual(['BMW 3 Series']);
    expect(names('dacia logan')).toEqual(['Dacia Logan']);
    for (const query of ['toyota', 'mercedes', 'volkswagen']) {
      const found = names(query).map((n) => n.toLowerCase());
      expect(new Set(found).size).toBe(found.length);
      expect(found.filter((n) => /\d\.\d|doors|\(/.test(n))).toEqual([]);
    }
  });

  it('waits for something to search for', () => {
    expect(names('')).toEqual([]);
    expect(names('a')).toEqual([]);
  });
});

describe('years', () => {
  it('lists the newest first, back far enough for an old car', () => {
    const golf = yearsOf('Volkswagen Golf', 2026);
    expect(golf.slice(0, 3)).toEqual([2026, 2025, 2024]);
    expect(golf).toContain(1980);
    expect(yearsOf('Toyota Aqua', 2026).at(-1)).toBe(1995);
  });
});

/** An engine as its row reads. */
const rows = (name: string, year: number) =>
  enginesOf(name, year).map((e) =>
    [e.title, e.fuel, e.gearbox, e.hp, e.body, e.tank, e.average].join(' '),
  );

describe('engines', () => {
  it('reads them from the fuel list, with a Japanese name using the other name’s', () => {
    expect(rows('Toyota Vitz', 2018)).toEqual([
      '1.3 L petrol automatic 85  42 6.4',
      '1.3 L petrol manual 85  42 5.8',
      '1.5 L petrol automatic 109  42 6.4',
      '1.5 L petrol manual 109  42 5.9',
      '1.5 L petrol automatic 106 Sedan 43 6.9',
      '1.5 L petrol manual 106 Sedan 43 6.7',
    ]);
    expect(rows('Toyota Vitz', 2010)).toContain('1.4 L diesel automatic 90  42 4.2');
  });

  it('puts the plain model before its Variant and Plus, and leaves other cars out', () => {
    const golf = enginesOf('Volkswagen Golf', 2012);
    const firstOther = golf.findIndex((e) => /Plus|Variant/.test(e.body));
    expect(firstOther).toBeGreaterThan(0);
    expect(golf.slice(firstOther).every((e) => e.body !== '')).toBe(true);
    expect(golf.some((e) => e.fuel === 'diesel' && e.litres === '1.6' && e.body === '')).toBe(true);
    const corolla = enginesOf('Toyota Corolla', 2008);
    expect(corolla.length).toBeGreaterThan(0);
    expect(corolla.filter((e) => /Verso|Cross|Axio/.test(e.label))).toEqual([]);
    expect(enginesOf('Mazda 2', 2015).every((e) => /^MAZDA 2 /.test(e.label))).toBe(true);
  });

  it('knows an engine without a displacement by its badge', () => {
    const bmw = enginesOf('BMW 3 Series', 2008);
    expect(bmw).toContainEqual(
      expect.objectContaining({ title: '318d', fuel: 'diesel', gearbox: 'manual', hp: 122 }),
    );
    expect(bmw).toContainEqual(expect.objectContaining({ title: '320td', fuel: 'diesel' }));
    expect(bmw).toContainEqual(expect.objectContaining({ title: '320Cd', fuel: 'diesel' }));
    expect(bmw.filter((e) => e.title === 'Motor')).toEqual([]);
  });

  it('keeps the coupé rows that name no displacement', () => {
    expect(enginesOf('Mercedes-Benz C 180 Coupé', 2012).map((e) => [e.tank, e.average])).toEqual([
      [59, 6.1],
      [59, 6.8],
      [59, 6.4],
    ]);
  });

  it('lists engines that read the same once', () => {
    const read = rows('Volkswagen Golf', 2012);
    expect(new Set(read).size).toBe(read.length);
  });

  it('has none where the fuel list has none', () => {
    expect(enginesOf('Toyota Aqua', 2018)).toEqual([]);
    expect(enginesOf('Volkswagen Golf', 1950)).toEqual([]);
  });
});

describe('typical values', () => {
  it('are the medians of the model’s engines that year', () => {
    expect(typicalValues(enginesOf('Toyota Vitz', 2018))).toEqual({ tank: 42, average: 6.4 });
  });

  it('are none without engines', () => {
    expect(typicalValues([])).toBeUndefined();
  });
});

describe('picture', () => {
  it('is a photo from at most three years away', () => {
    expect(pictureFor('Toyota Vitz', 2018)).toEqual({ use: 'toyota-vitz-2018' });
    expect(pictureFor('Volkswagen Golf', 2014)).toEqual({ use: 'volkswagen-golf-2017' });
    expect(pictureFor('BMW 3 Series', 2008)).toEqual({ use: 'bmw-3-series-e90-2008' });
    expect(pictureFor('Mercedes-Benz C 180 Coupé', 2012)).toEqual({
      use: 'mercedes-benz-c-180-coup-2012',
    });
  });

  it('is otherwise only offered', () => {
    expect(pictureFor('Toyota Vitz', 2010)).toEqual({
      older: { id: 'toyota-vitz-2018', year: 2018 },
    });
    expect(pictureFor('Volkswagen Golf', 2012)).toEqual({
      older: { id: 'volkswagen-golf-2017', year: 2017 },
    });
  });

  it('can be nearer by the chosen engine’s label, but never another car’s', () => {
    const e90 = enginesOf('BMW 3 Series', 2008)[0].label;
    expect(pictureFor('BMW 3 Series', 2011, e90)).toEqual({ use: 'bmw-3-series-e90-2008' });
    const yaris = enginesOf('Toyota Vitz', 2014)[0].label;
    expect(pictureFor('Toyota Vitz', 2014, yaris)).toEqual({
      older: { id: 'toyota-vitz-2018', year: 2018 },
    });
  });

  it('is none for a model without a photo', () => {
    expect(pictureFor('Dacia Logan', 2012)).toEqual({});
  });
});

describe('body type', () => {
  it('is guessed from the model and the engine’s body', () => {
    expect(bodyGuess('Toyota Vitz')).toBe('hatchback');
    expect(bodyGuess('Toyota RAV4')).toBe('suv');
    expect(bodyGuess('Toyota Corolla')).toBe('sedan');
    expect(bodyGuess('Toyota Vitz', 'Sedan')).toBe('sedan');
    expect(bodyGuess('Toyota Corolla', 'Touring Sports')).toBe('hatchback');
  });
});
