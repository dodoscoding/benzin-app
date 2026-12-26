import { beforeEach, expect, it, vi } from 'vitest';
import { carPaint } from '../../modules/car-paint';
import { paint, readStance, red } from './garage';
import { paintPhoto } from './paintPhoto';
import { bundledPhoto } from './references';

vi.mock('../../modules/car-paint', () => ({ carPaint: { paint: vi.fn() } }));
const native = vi.mocked(carPaint!.paint);
const source = await bundledPhoto('toyota-vitz-2018');
const empty = { lowest: Array(600).fill(-1), width: 600, height: 400 };

beforeEach(() => {
  native.mockReset();
});

it('leaves the painting to the native part', async () => {
  native.mockResolvedValue({ ...empty, png: 'painted' });
  expect(await paintPhoto(source, '#225297')).toMatchObject({ png: 'painted' });
  expect(native).toHaveBeenCalledExactlyOnceWith(source, '#225297');
});

it.each([undefined, red])('keeps the picture as it is for the colour %s', async (color) => {
  native.mockResolvedValue({ ...empty, png: null });
  expect(await paintPhoto(source, color)).toMatchObject({ png: source });
  expect(native).toHaveBeenCalledExactlyOnceWith(source, null);
});

it('paints by itself when the native part fails', async () => {
  native.mockRejectedValue(Error('Unexpected format'));
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  expect(await paintPhoto(source, '#225297')).toEqual({
    png: paint(source, '#225297'),
    stance: readStance(source),
  });
  expect(warn).toHaveBeenCalledOnce();
  warn.mockRestore();
});
