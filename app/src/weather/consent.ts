import Storage from 'expo-sqlite/kv-store';
import { forgetSkyPlace } from '../screens/savedScene';

/** Whether the driver agreed to send their approximate location for the weather. */
const KEY = 'weatherAnswer';

/**
 * Whether they agreed to send it for the scene of the main screen as well: `yes` only while the app
 * is open, which is what an older version asked, or `always` by the widgets too.
 */
const SCENE_KEY = 'sceneWeather';

/** Set while the last answer could not be saved: whatever is kept, nothing may be sent then. */
let unsaved = false;

export function weatherAnswer(): 'yes' | 'no' | undefined {
  if (unsaved) return 'no';
  try {
    const answer = Storage.getItemSync(KEY);
    return answer === 'yes' || answer === 'no' ? answer : undefined;
  } catch (error) {
    console.warn('Weather answer not read', error);
    return undefined;
  }
}

export function answerWeather(allowed: boolean): void {
  unsaved = true;
  Storage.setItemSync(KEY, allowed ? 'yes' : 'no');
  // Weather that is switched on again later is not for the scene until the driver says so again.
  if (!allowed) Storage.removeItemSync(SCENE_KEY);
  unsaved = false;
  if (!allowed) forgetSkyPlace();
}

/** Whether the weather may be asked for the scene. Without the driver's answer it may not. */
export const sceneWeatherAllowed = () => ['yes', 'always'].includes(sceneAnswer());

/** Whether the widgets may ask for it too, while the app is closed. */
export const widgetWeatherAllowed = () => sceneAnswer() === 'always';

function sceneAnswer(): string {
  try {
    return (weatherAnswer() === 'yes' && Storage.getItemSync(SCENE_KEY)) || '';
  } catch (error) {
    console.warn('Weather answer for the scene not read', error);
    return '';
  }
}

export function allowSceneWeather(): void {
  answerWeather(true);
  Storage.setItemSync(SCENE_KEY, 'always');
}

export function refuseSceneWeather(): void {
  Storage.removeItemSync(SCENE_KEY);
}

export function forgetWeatherAnswer(): void {
  Storage.removeItemSync(KEY);
  Storage.removeItemSync(SCENE_KEY);
  unsaved = false;
}
