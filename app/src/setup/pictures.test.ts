import { describe, expect, it, vi } from 'vitest';
import { anyPicture, enginesOf, pictureFor } from './carFinder';

// One photo of each, whatever the real catalog has by now.
vi.mock('../garage/catalog.json', () => ({
  default: [
    { id: 'toyota-vitz-2018', name: 'Toyota Vitz', year: 2018, png: '' },
    { id: 'volkswagen-golf-2017', name: 'Volkswagen Golf', year: 2017, png: '' },
    { id: 'bmw-3-series-sedan-2023', name: 'BMW 3 Series Sedan', year: 2023, png: '' },
    { id: 'bmw-3-series-e90-2008', name: 'BMW 3 Series Sedan (E90)', year: 2008, png: '' },
    { id: 'mercedes-benz-c-180-coup-2012', name: 'Mercedes-Benz C 180 Coupé', year: 2012, png: '' },
    { id: 'nissan-march-2019', name: 'Nissan March', year: 2019, png: '', from: 2011, to: 2022 },
  ],
}));

describe('picture', () => {
  it('is used for all the years its generation was sold', () => {
    expect(pictureFor('Nissan March', 2011)).toEqual({ use: 'nissan-march-2019' });
    expect(pictureFor('Nissan March', 2010)).toEqual({
      older: { id: 'nissan-march-2019', year: 2019 },
    });
  });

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

it('shows a photo of the model before the year is known', () => {
  expect(anyPicture('Toyota Vitz')).toBe('toyota-vitz-2018');
  expect(anyPicture('BMW 3 Series')).toBe('bmw-3-series-sedan-2023');
  expect(anyPicture('Opel Vectra')).toBeUndefined();
});
