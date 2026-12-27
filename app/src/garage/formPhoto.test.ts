import { expect, it } from 'vitest';
import { red, type Finish } from './garage';
import { photoFor, photoWhileTyping } from './formPhoto';

// The newest one, which a name without a year brings.
const BLUE_VITZ = { id: photoFor('Toyota Vitz')!.id, color: '#225297' };

/** What is shown after each letter of the name, as the form does it. */
function type(name: string, chosen?: Finish) {
  let shown = chosen;
  for (let i = 1; i <= name.length; i++) shown = photoWhileTyping(name.slice(0, i), shown, chosen);
  return shown;
}

it('keeps the chosen picture and colour when the car gets a nickname', () => {
  expect(type('Kara Şimşek', BLUE_VITZ)).toEqual(BLUE_VITZ);
  // "Polo" on the way there is a model.
  expect(photoWhileTyping('Polo', BLUE_VITZ, BLUE_VITZ)?.id).toContain('polo');
  expect(type('Polonya', BLUE_VITZ)).toEqual(BLUE_VITZ);
  expect(type('Toyota Vitz', BLUE_VITZ)).toEqual(BLUE_VITZ);
});

it('follows a typed model, and drops its picture when the name no longer says it', () => {
  expect(type('Toyota Vitz')).toEqual({ ...BLUE_VITZ, color: red });
  expect(photoWhileTyping('Kara', { ...BLUE_VITZ, color: red })).toBeUndefined();
  expect(type('Volkswagen Golf', BLUE_VITZ)).toMatchObject({ color: red });
});

it('finds no picture for an engine of an unknown model', () => {
  expect(photoFor('Kara Şimşek', 2018, [BLUE_VITZ])).toBeUndefined();
  expect(photoFor('Toyota Vitz', undefined, [BLUE_VITZ])).toBe(BLUE_VITZ);
});
