import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SavedCar } from '../db/rules';
import { saveSetup, type SaveStorage } from './saveSetup';

const car: SavedCar = { name: 'Egea', bodyType: 'sedan', tankLitres: 50, averageConsumption: 7 };
const finish = { id: 'toyota-vitz-2018', color: '#a6b0bb' };
const request = { adding: false, owner: 1, car, level: 0.5, finish, confirmed: false };

let store: { [K in keyof SaveStorage]: ReturnType<typeof vi.fn<SaveStorage[K]>> };
beforeEach(() => {
  store = {
    activeCar: vi.fn(() => 1),
    addCar: vi.fn(() => null),
    saveCarAndLevel: vi.fn(() => null),
    saveFinish: vi.fn(),
    storePhoto: vi.fn(),
  };
});

describe('saving at the end of setup', () => {
  it('saves the car, then its picture', () => {
    expect(saveSetup(store, request)).toBe('saved');
    expect(store.saveCarAndLevel).toHaveBeenCalledWith(car, 0.5, false);
    expect(store.addCar).not.toHaveBeenCalled();
    expect(store.saveFinish).toHaveBeenCalledWith(finish);
    expect(store.storePhoto).toHaveBeenCalledWith(finish);
  });

  it('adds a car beside the active one', () => {
    store.activeCar.mockReturnValue(7);
    expect(saveSetup(store, { ...request, adding: true })).toBe('saved');
    expect(store.addCar).toHaveBeenCalledWith(car, 0.5, false);
    expect(store.saveCarAndLevel).not.toHaveBeenCalled();
  });

  it('keeps no photo where the car is drawn', () => {
    expect(saveSetup(store, { ...request, finish: undefined })).toBe('saved');
    expect(store.saveFinish).toHaveBeenCalledWith(undefined);
    expect(store.storePhoto).not.toHaveBeenCalled();
  });

  it('keeps the picture for later when the level is not saved', () => {
    store.saveCarAndLevel.mockReturnValue('levelNotSaved');
    expect(saveSetup(store, request)).toBe('levelNotSaved');
    expect(store.saveFinish).not.toHaveBeenCalled();
  });

  it('says that only the picture was lost when saving it fails', () => {
    store.saveFinish.mockImplementation(() => {
      throw Error('full');
    });
    expect(saveSetup(store, request)).toBe('savedWithoutPicture');
  });

  it('saves nothing once another car is active', () => {
    store.activeCar.mockReturnValue(2);
    expect(saveSetup(store, request)).toBe('carChanged');
    expect(store.saveCarAndLevel).not.toHaveBeenCalled();
    expect(store.saveFinish).not.toHaveBeenCalled();
  });

  it('asks about unusual values once', () => {
    store.saveCarAndLevel.mockImplementation((_car, _level, confirmed) =>
      confirmed ? null : 'unusualValues',
    );
    expect(saveSetup(store, request)).toBe('unusualValues');
    expect(store.saveFinish).not.toHaveBeenCalled();
    expect(saveSetup(store, { ...request, confirmed: true })).toBe('saved');
  });
});
