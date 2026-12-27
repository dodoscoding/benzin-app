import Storage from 'expo-sqlite/kv-store';

/** Whether the driver agreed to send their approximate location for the weather. */
const KEY = 'weatherAnswer';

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
  unsaved = false;
}

export function forgetWeatherAnswer(): void {
  Storage.removeItemSync(KEY);
  unsaved = false;
}
