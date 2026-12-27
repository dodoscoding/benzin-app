import { describe, expect, it } from 'vitest';
import {
  anyPicture,
  bodyGuess,
  enginesOf,
  findModels,
  pictureFor,
  readListedModels,
  searchModels,
  typicalValues,
  yearsOf,
} from './carFinder';
import listedModels from './listedModels.json';

const names = (query: string) => findModels(query).map((m) => m.name);

it('has the models of the fuel list as they are now', () => {
  // If this fails, run `npm run listed-models -w app`.
  expect(listedModels).toEqual(readListedModels());
});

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

  it.each([
    ['bmw 320i', 'BMW 3 Series'],
    ['bmw 320d', 'BMW 3 Series'],
    ['bmw 116i', 'BMW 1 Series'],
    ['bmw 118i', 'BMW 1 Series'],
    ['320i', 'BMW 3 Series'],
    ['bmw e46', 'BMW 3 Series'],
    ['mercedes c200', 'Mercedes-Benz C-Class'],
    ['mercedes c 200', 'Mercedes-Benz C-Class'],
    ['mercedes e200', 'Mercedes-Benz E-Class'],
    ['e220', 'Mercedes-Benz E-Class'],
    ['mercedes a180', 'Mercedes-Benz A-Class'],
    ['c serisi', 'Mercedes-Benz C-Class'],
    ['golf 7', 'Volkswagen Golf'],
    ['volkswagen golf 7 2015', 'Volkswagen Golf'],
    ['golf gti', 'Volkswagen Golf'],
    ['golf 1.6 tdi', 'Volkswagen Golf'],
    ['a4 2.0 tdi', 'Audi A4'],
    ['audi a3 sportback', 'Audi A3'],
    ['clio 4', 'Renault Clio'],
    ['megane 2', 'Renault Megane'],
    ['civic 1.6', 'Honda Civic'],
    ['seat leon fr', 'SEAT Leon'],
    ['swift sport', 'Suzuki Swift'],
    ['toyota yaris hybrid', 'Toyota Yaris'],
    ['corollacross', 'Toyota Corolla Cross'],
    ['crv', 'Honda CR-V'],
    ['chr', 'Toyota C-HR'],
    ['hrv', 'Honda HR-V'],
    ['cx5', 'Mazda CX-5'],
    ['rav 4', 'Toyota RAV4'],
  ])('finds "%s"', (query, model) => {
    expect(names(query)).toContain(model);
  });

  it('matches from the start of a word', () => {
    expect(names('rio')).toContain('Kia Rio');
    expect(names('rio').filter((n) => /cabriolet/i.test(n))).toEqual([]);
    expect(names('fit')).not.toContain('TVR Griffith');
  });

  it.each([
    ['egea', 'Fiat Tipo'],
    ['ix35', 'Hyundai Tucson'],
    ['thalia', 'Renault Symbol'],
    ['atenza', 'Mazda 6'],
    ['premacy', 'Mazda 5'],
    ['rvr', 'Mitsubishi ASX'],
    ['airtrek', 'Mitsubishi Outlander'],
    ['azera', 'Hyundai Grandeur'],
    ['h-1', 'Hyundai i800'],
    ['tiburon', 'Hyundai Coupe'],
    ['magentis', 'Kia Optima'],
    ['edix', 'Honda FR-V'],
  ])('finds "%s" by its second name', (query, model) => {
    expect(names(query)).toContain(model);
  });

  it('keeps apart names that differ by a + only', () => {
    expect(names('peugeot 206')).toContain('Peugeot 206');
    expect(names('peugeot 206')).toContain('Peugeot 206+');
  });

  it('lists no broken or doubled name', () => {
    const all = [
      'alfa', 'aston', 'audi', 'bmw', 'bugatti', 'chevrolet', 'citroen', 'ds', 'fiat', 'ford', 'gmc',
      'hyundai', 'infiniti', 'kia', 'lexus', 'mazda', 'mercedes', 'mini', 'mitsubishi', 'nissan',
      'peugeot', 'ram', 'renault', 'suzuki', 'vauxhall', 'volkswagen', 'proton', 'daewoo',
    ].flatMap(names);
    expect(all.filter((n) => /[a-z0-9] ?\/ ?[a-z]/i.test(n))).toEqual([]);
    expect(
      all.filter((n) =>
        /C Class|AMG Mercedes|Vauxhall Opel|Bugati|Peugeot SW|F55|DS Citroen|DS DS|Atlass|Turneo| Cab$/.test(
          n,
        ),
      ),
    ).toEqual([]);
  });

  it('waits for something to search for', () => {
    expect(names('')).toEqual([]);
    expect(names('a')).toEqual([]);
  });
});

describe('how the search found them', () => {
  const found = (query: string) => {
    const { models, ...how } = searchModels(query);
    return { ...how, names: models.map((m) => m.name) };
  };

  it('corrects a misspelled model', () => {
    expect(found('Toyota Yrais')).toEqual({
      how: 'corrected',
      corrected: 'Toyota Yaris',
      names: ['Toyota Vitz', 'Toyota Yaris', 'Toyota Yaris Cross', 'Toyota Yaris Verso'],
    });
  });

  it.each([
    ['toyta yaris', 'toyota yaris', 'Toyota Yaris'],
    ['volkswagn golf', 'volkswagen golf', 'Volkswagen Golf'],
    ['hyundia tucson', 'hyundai tucson', 'Hyundai Tucson'],
    // As close to Honda: the model after it decides.
    ['hunday i20', 'hyundai i20', 'Hyundai i20'],
    ['toyta yrais 2015', 'toyota yaris', 'Toyota Yaris'],
    ['Toyota Yrais dizel', 'Toyota Yaris', 'Toyota Yaris'],
  ])('corrects "%s"', (query, corrected, model) => {
    expect(found(query)).toMatchObject({ how: 'corrected', corrected });
    expect(found(query).names).toContain(model);
  });

  it.each([
    'golf',
    'golf gti',
    'golf 1.6 tdi',
    'golf highline',
    'golf manuel',
    'clio 4',
    'clio otomatik',
    'corolla benzinli',
    'toyota yaris hybrid',
    'passat comfortline',
    'bmw 320i',
    'bmw 3 serisi',
    'mercedes c serisi',
    'corolla model 2015',
  ])('leaves "%s" as it is', (query) => {
    expect(found(query).how).not.toBe('corrected');
    expect(found(query).names).not.toEqual([]);
  });

  it('says which words at the end matched nothing, as they were typed', () => {
    expect(found('golf GTI')).toMatchObject({ how: 'ignored', words: 'GTI' });
    expect(found('2015 Passat Comfortline 1.6')).toMatchObject({
      how: 'ignored',
      words: 'Comfortline 1.6',
    });
    expect(found('golf')).toMatchObject({ how: 'exact' });
    expect(found('zzzz')).toEqual({ how: 'exact', names: [] });
  });

  it.each(['tesle', 'tesle model 3', 'nisan leaf'])('finds no electric car by "%s"', (query) => {
    expect(found(query).names).toEqual([]);
  });

  it.each(['taycan', 'porsche taycan', 'porshe taycan'])('finds no car by "%s"', (query) => {
    expect(found(query).names).toEqual([]);
  });

  it.each([
    'benzin',
    'petrol',
    'manual',
    'estate',
    'kabrio',
    'dogan',
    'dogan slx',
    'jaecoo',
    'scania',
    'trafic',
    'starex',
  ])('does not take "%s" for another word', (query) => {
    expect(found(query)).toEqual({ how: 'exact', names: [] });
  });

  it('keeps a corrected word and names the ones it ignored after it', () => {
    expect(found('Toyota Yrais dizel')).toMatchObject({
      how: 'corrected',
      corrected: 'Toyota Yaris',
      words: 'dizel',
    });
    expect(found('Toyota Yrais')).not.toHaveProperty('words');
  });

  it('does not take a misspelled electric car for another one', () => {
    expect(found('nissan laef')).toMatchObject({ how: 'ignored', words: 'laef' });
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

describe('rows under another name', () => {
  it('gives a model the engines of its rows', () => {
    expect(enginesOf('Mini Cooper', 2016).map((e) => e.tank)).toContain(40);
    expect(enginesOf('Renault Symbol', 2010).map((e) => e.tank)).toContain(54);
    expect(enginesOf('DS 3', 2012).map((e) => e.tank)).toContain(48);
    expect(enginesOf('Kia Ceed', 2008).some((e) => /cee'd/.test(e.label))).toBe(true);
  });

  it('titles a Mercedes by its badge', () => {
    const c = enginesOf('Mercedes-Benz C-Class', 2005).map((e) => e.title);
    expect(c).toContain('200 CDI');
    expect(c).toContain('180 Kompressor');
    expect(c).not.toContain('Motor');
    const e = enginesOf('Mercedes-Benz E-Class', 2005).map((engine) => engine.title);
    expect(e).toContain('220 CDI');
    expect(e).not.toContain('Motor');
  });

  it('leaves out rows with a tank or a consumption that can’t be right', () => {
    // The list has a Civic with a 10 L tank and a plug-in hybrid with 0.8 L/100.
    expect(enginesOf('Honda Civic', 2010).filter((e) => e.tank < 20)).toEqual([]);
    expect(enginesOf('Mercedes-Benz E-Class', 2025).filter((e) => e.average < 2)).toEqual([]);
    expect(enginesOf('Toyota C-HR', 2025).filter((e) => e.average < 2)).toEqual([]);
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

  it.each([
    'Peugeot 206', 'Peugeot 207', 'Peugeot 307', 'Peugeot 208', 'Peugeot 308', 'Fiat 500',
    'Fiat Punto', 'Hyundai Getz', 'Skoda Fabia', 'Smart fortwo', 'Mini Cooper', 'Volkswagen up!',
  ])('knows %s as a hatchback', (name) => {
    expect(bodyGuess(name)).toBe('hatchback');
  });

  it.each([
    'Mitsubishi Pajero', 'Land Rover Freelander', 'Jeep Renegade', 'Jeep Compass', 'Subaru XV',
    'Chevrolet Captiva', 'Nissan Patrol', 'Peugeot 5008', 'Toyota Hilux', 'Mitsubishi L200',
    'Nissan Navara', 'Ford Transit', 'Volkswagen Caddy',
  ])('draws %s as an SUV', (name) => {
    expect(bodyGuess(name)).toBe('suv');
  });

  it('takes three or five doors for a hatchback', () => {
    expect(bodyGuess('Nissan Almera', '', 'NISSAN Almera 3 Doors 1.5L')).toBe('hatchback');
    expect(bodyGuess('Nissan Almera', '', 'NISSAN Almera 5 doors 1.5L')).toBe('hatchback');
    expect(bodyGuess('Nissan Almera', '', 'NISSAN Almera 4 doors 1.5L')).toBe('sedan');
    expect(bodyGuess('Nissan Patrol', '', 'NISSAN Patrol 5 doors 3.0L')).toBe('suv');
  });
});

it('shows a photo of the model before the year is known', () => {
  expect(anyPicture('Toyota Vitz')).toBe('toyota-vitz-2018');
  expect(anyPicture('BMW 3 Series')).toBe('bmw-3-series-sedan-2023');
  expect(anyPicture('Opel Vectra')).toBeUndefined();
});
