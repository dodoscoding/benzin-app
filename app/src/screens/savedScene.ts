import storage from 'expo-sqlite/kv-store';
import { sceneFrom, type Scene } from './scenes';

const KEY = 'scene';
const listeners = new Set<() => void>();

/** The road chosen for the main screen, which the widgets show too. */
export function savedScene(): Scene {
  try {
    return sceneFrom(storage.getItemSync(KEY));
  } catch {
    return sceneFrom(null);
  }
}

export function saveScene(scene: Scene): void {
  try {
    storage.setItemSync(KEY, scene);
  } catch {
    console.warn('Scene not saved');
    return;
  }
  listeners.forEach((listener) => listener());
}

export function onSceneChanged(listener: () => void): void {
  listeners.add(listener);
}
