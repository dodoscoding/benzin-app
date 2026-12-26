import {
  cancelScheduledNotificationAsync,
  dismissNotificationAsync,
  getAllScheduledNotificationsAsync,
  getPermissionsAsync,
  getPresentedNotificationsAsync,
  SchedulableTriggerInputTypes,
  scheduleNotificationAsync,
} from 'expo-notifications';
import { AppState } from 'react-native';
import { subscribe } from '../db/changes';
import { currentLanguage, onLanguageChanged } from '../i18n';
import { requestNotifications, run } from '../stations/notifications';
import { dueKey, PREFIX, reminders } from './due';
import { activeDueDates } from './store';

/** The dates iOS was last given reminders for, so that a recorded trip doesn't schedule them again. */
let scheduled: string | undefined;

/** Makes the waiting reminders match the stored dates, and removes shown ones of older dates. */
function sync(): void {
  run(async () => {
    const dues = activeDueDates();
    const signature = JSON.stringify([dues, currentLanguage()]);
    if (signature === scheduled) return;
    scheduled = undefined;
    const wanted = reminders(dues, Date.now());
    for (const { identifier } of await getAllScheduledNotificationsAsync()) {
      if (identifier.startsWith(PREFIX) && !wanted.some((w) => w.identifier === identifier))
        await cancelScheduledNotificationAsync(identifier);
    }
    for (const { request } of await getPresentedNotificationsAsync()) {
      const { identifier } = request;
      if (identifier.startsWith(PREFIX) && !dues.some((due) => identifier.startsWith(dueKey(due))))
        await dismissNotificationAsync(identifier);
    }
    // Without permission the dates are only shown in the app. Asked again when it is next opened.
    if (dues.length > 0 && !(await getPermissionsAsync()).granted) return;
    for (const { identifier, title, body, at } of wanted) {
      // The same identifier replaces the one that waits.
      await scheduleNotificationAsync({
        identifier,
        content: { title, body },
        trigger: { type: SchedulableTriggerInputTypes.DATE, date: at },
      });
    }
    scheduled = signature;
  });
}

/** Call at every launch. */
export function startDueReminders(): void {
  sync();
  subscribe(sync);
  onLanguageChanged(sync);
  // Notifications may have been allowed, or the time zone changed, meanwhile.
  AppState.addEventListener('change', (state) => {
    if (state !== 'active') return;
    scheduled = undefined;
    sync();
  });
}

/** Asks iOS for notifications the first time, and says whether they are allowed. */
export async function allowReminders(): Promise<boolean> {
  await requestNotifications();
  sync();
  return (await getPermissionsAsync()).granted;
}
