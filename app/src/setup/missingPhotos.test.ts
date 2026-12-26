import { expect, it } from 'vitest';
import { yearsToAsk } from './missingPhotos';

it('asks for as few photos as cover every year', () => {
  expect(yearsToAsk([])).toEqual([]);
  expect(yearsToAsk([2020])).toEqual([2020]);
  expect(yearsToAsk([2005, 2006, 2007, 2008, 2009, 2010, 2011])).toEqual([2008]);
  expect(yearsToAsk([2005, 2006, 2007, 2008, 2009, 2010, 2011, 2012])).toEqual([2008, 2012]);
  expect(yearsToAsk([2005, 2015])).toEqual([2005, 2015]);
});
