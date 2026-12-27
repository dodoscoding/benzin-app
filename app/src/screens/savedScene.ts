import storage from 'expo-sqlite/kv-store';
import { sceneAt, sceneChanges, type Sky } from '../weather/sky';
import { choiceFrom, type Choice, type Scene } from './scenes';

const KEY = 'scene';
const SKY_KEY = 'sceneSky';
/** The place of that forecast, rounded, for the widgets to ask again. */
const PLACE_KEY = 'scenePlace';
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((listener) => listener());

/** What the driver chose for the main screen, which the widgets show too. */
export function savedChoice(): Choice {
  try {
    return choiceFrom(storage.getItemSync(KEY));
  } catch {
    return choiceFrom(null);
  }
}

/** The last forecast for the scene. */
export function savedSky(): Sky | null {
  try {
    return JSON.parse(storage.getItemSync(SKY_KEY) ?? 'null');
  } catch {
    return null;
  }
}

/** The scene to show now. */
export function savedScene(): Scene {
  const choice = savedChoice();
  return choice === 'auto' ? sceneAt(savedSky(), Date.now()) : choice;
}

/** The scenes that come after it by themselves. None for a scene the driver chose. */
export const laterScenes = () =>
  savedChoice() === 'auto' ? sceneChanges(savedSky(), Date.now()) : [];

export function saveScene(choice: Choice): void {
  try {
    storage.setItemSync(KEY, choice);
  } catch {
    console.warn('Scene not saved');
    return;
  }
  changed();
}

export function saveSky(sky: Sky, place: string): void {
  storage.setItemSync(SKY_KEY, JSON.stringify(sky));
  storage.setItemSync(PLACE_KEY, place);
  changed();
}

export function forgetSky(): void {
  storage.removeItemSync(SKY_KEY);
  forgetSkyPlace();
}

/** The widgets stop asking for the weather. */
export function forgetSkyPlace(): void {
  storage.removeItemSync(PLACE_KEY);
  changed();
}

/** Where the widgets ask for the weather, or empty where the scene doesn't follow it. */
export function skyPlace(): string {
  try {
    return savedChoice() === 'auto' ? (storage.getItemSync(PLACE_KEY) ?? '') : '';
  } catch {
    return '';
  }
}

/** The time of day may have changed the scene. */
export const sceneMayHaveChanged = changed;

/** Calls back after the choice or the weather changed. Returns a function that stops this. */
export function onSceneChanged(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
