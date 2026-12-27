import { AppState } from 'react-native';
import {
  savedChoice,
  savedScene,
  savedSky,
  forgetSky,
  saveScene,
  saveSky,
  sceneMayHaveChanged,
  skyPlace,
} from '../screens/savedScene';
import type { Choice } from '../screens/scenes';
import type { Text } from '../i18n';
import {
  allowSceneWeather,
  refuseSceneWeather,
  sceneWeatherAllowed,
  widgetWeatherAllowed,
} from './consent';
import { placeQuery, skyForecast } from './forecast';
import { weatherPlace } from './place';
import { weatherAt } from './sky';

/** The forecast is asked for this often at most, and the time of day is looked at this often. */
const FRESH_MS = 3_600_000;
const LOOK_MS = 60_000;
/** After a request that failed, the next one waits. */
const RETRY_MS = 5 * 60_000;

const wanted = () => savedChoice() === 'auto' && sceneWeatherAllowed();

let running: Promise<void> | undefined;
let triedAt = 0;

async function fetchSky() {
  try {
    const place = await weatherPlace();
    if (!place || !('latitude' in place) || !wanted()) return;
    const query = placeQuery(place.latitude, place.longitude);
    const sky = await skyForecast(query);
    // Switched off or deleted while it was loading: it isn't kept.
    if (wanted()) saveSky(sky, widgetWeatherAllowed() ? query : '');
  } catch (error) {
    console.warn('No weather for the scene', error);
  }
}

/** Gets the forecast for the scene when it is due, and only if the driver chose and agreed. */
export function refreshSky(): Promise<void> {
  if (running) return running;
  const now = Date.now();
  // A clock that was moved back doesn't count as fresh.
  const since = (time: number, length: number) => now >= time && now - time < length;
  // The widgets need the place of a forecast that was fetched before they were allowed to ask.
  const complete = !!skyPlace() || !widgetWeatherAllowed();
  if (!wanted() || (complete && since(savedSky()?.at ?? 0, FRESH_MS)) || since(triedAt, RETRY_MS))
    return Promise.resolve();
  triedAt = now;
  running = fetchSky().finally(() => (running = undefined));
  return running;
}

let shown: string | undefined;
function look() {
  if (AppState.currentState !== 'active' || savedChoice() !== 'auto') return;
  const scene = savedScene();
  if (scene !== shown) sceneMayHaveChanged();
  shown = scene;
  void refreshSky();
}

/** Keeps the scene in step with the weather and the time of day while the app is open. */
export function startAutoScene(): void {
  look();
  AppState.addEventListener('change', look);
  setInterval(look, LOOK_MS);
}

/** Saves the choice. Returns whether the driver has yet to be asked about the weather. */
export function chooseScene(choice: Choice): boolean {
  saveScene(choice);
  void refreshSky();
  return choice === 'auto' && !widgetWeatherAllowed();
}

export function agreeToSceneWeather(): Promise<void> {
  allowSceneWeather();
  triedAt = 0;
  return refreshSky();
}

/** Also takes back what was agreed to for the open app only. */
export function followOnlyTheTime(): void {
  refuseSceneWeather();
  forgetSky();
}

/** What is said under the choices while the scene changes by itself. */
export function sceneNote(): Text | undefined {
  if (savedChoice() !== 'auto') return undefined;
  if (sceneWeatherAllowed() && !widgetWeatherAllowed())
    return 'Widget’ın da havayı izlemesi için “Havaya göre”ye yeniden dokun.';
  if (weatherAt(savedSky(), Date.now())) return 'Hava verisi: Open-Meteo.com (CC BY 4.0)';
  return sceneWeatherAllowed()
    ? 'Hava henüz alınamadı. Tema şimdilik saate göre değişiyor.'
    : 'Tema yalnızca saate göre değişiyor.';
}
