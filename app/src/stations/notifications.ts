import {
  addNotificationResponseReceivedListener,
  cancelAllScheduledNotificationsAsync,
  cancelScheduledNotificationAsync,
  clearLastNotificationResponse,
  DEFAULT_ACTION_IDENTIFIER,
  dismissAllNotificationsAsync,
  dismissNotificationAsync,
  getLastNotificationResponse,
  getPermissionsAsync,
  requestPermissionsAsync,
  SchedulableTriggerInputTypes,
  scheduleNotificationAsync,
  type NotificationResponse,
} from 'expo-notifications';
import { dueCarId } from '../due/due';
import { clock } from '../screens/trips';
import type { StationNotifier } from './stationQuestions';
import { t } from '../i18n';

const identifier = (questionId: number) => `station-question-${questionId}`;

let queue: Promise<unknown> = Promise.resolve();

/** One at a time, so that a cancel right after a schedule comes last. */
export function run(task: () => Promise<unknown>): void {
  queue = queue
    .then(task)
    .catch((error) => console.error('Notification failed', error));
}

export const stationNotifier: StationNotifier = {
  schedule({ id, stoppedAt }, at) {
    run(async () => {
      // Without permission the question is only a card. That is no failure.
      if (!(await getPermissionsAsync()).granted) return;
      await scheduleNotificationAsync({
        identifier: identifier(id),
        content: {
          title: t('Yakıt aldın mı?'),
          body: t('Saat {time}: istasyonda durdun.', { time: clock(stoppedAt) }),
          data: { questionId: id },
          // Without its entitlement this is expected to act like an ordinary notification. A free
          // Apple account can't sign that. With a paid one, add to ios.entitlements in app.json:
          // "com.apple.developer.usernotifications.time-sensitive": true
          interruptionLevel: 'timeSensitive',
        },
        trigger: { type: SchedulableTriggerInputTypes.DATE, date: at },
      });
    });
  },
  cancel(id) {
    // In this order, so that one shown in between is removed too.
    run(() => cancelScheduledNotificationAsync(identifier(id)));
    run(() => dismissNotificationAsync(identifier(id)));
  },
};

/** Takes back every waiting notification and removes the shown ones. Rejects when it can't. */
export function removeAllNotifications(): Promise<void> {
  // Behind what is queued, so that a notification being scheduled right now is removed too.
  const removed = queue.then(async () => {
    try {
      await cancelAllScheduledNotificationsAsync();
    } finally {
      await dismissAllNotificationsAsync();
    }
  });
  queue = removed.catch(() => {});
  return removed;
}

const REPORT_AHEAD = 'report-ahead';

/** What another driver marked on the road ahead. Only the latest, as the car has passed the others. */
export function warnAhead(title: string, body: string): void {
  run(async () => {
    if (!(await getPermissionsAsync()).granted) return;
    await scheduleNotificationAsync({
      identifier: REPORT_AHEAD,
      content: { title, body, sound: true, interruptionLevel: 'timeSensitive' },
      trigger: null,
    });
  });
}

const CAR_QUESTION = 'which-car';

/** Only the latest: the page it opens lists every trip that waits for its car. */
export function askWhichCar({ km, car }: { km: string; car: string }): void {
  run(async () => {
    if (!(await getPermissionsAsync()).granted) return;
    await scheduleNotificationAsync({
      identifier: CAR_QUESTION,
      content: {
        title: t('Hangi araçla gittin?'),
        body: t('Araç tanınmadı. {km} km şimdilik {car} aracına yazıldı.', { km, car }),
      },
      trigger: null,
    });
  });
}

export const carQuestionAnswered = () => run(() => dismissNotificationAsync(CAR_QUESTION));

/** What a tapped notification opens: a station question, the dates of a car, or the trips to give a car. */
export type NotificationTap = { question: number } | { papers: number } | { whichCar: true };

let onTap: ((tap: NotificationTap) => void) | undefined;
let waitingTap: NotificationTap | undefined;

function handleResponse({ actionIdentifier, notification }: NotificationResponse): void {
  clearLastNotificationResponse();
  if (actionIdentifier !== DEFAULT_ACTION_IDENTIFIER) return;
  const { content, identifier } = notification.request;
  const questionId = content.data?.questionId;
  const car = dueCarId(identifier);
  const tap =
    typeof questionId === 'number'
      ? { question: questionId }
      : car !== undefined
        ? { papers: car }
        : identifier === CAR_QUESTION
          ? { whichCar: true as const }
          : undefined;
  if (!tap) return;
  if (onTap) onTap(tap);
  else waitingTap = tap;
}

/** Call at every launch, outside React, because a tap can be what launched the app. */
export function prepareNotifications(): void {
  addNotificationResponseReceivedListener(handleResponse);
  const early = getLastNotificationResponse();
  if (early) handleResponse(early);
}

/** Whether a tap is waiting for the screens: it launched the app, or came before they were there. */
export function notificationTapWaiting(): boolean {
  return waitingTap !== undefined;
}

/**
 * Passes a tapped notification to the screens, also one tapped before they were there. The same tap
 * can come twice. Returns a function that stops this.
 */
export function onNotificationTapped(listener: (tap: NotificationTap) => void): () => void {
  onTap = listener;
  if (waitingTap !== undefined) listener(waitingTap);
  waitingTap = undefined;
  return () => {
    onTap = undefined;
  };
}

/** Shows the iOS window the first time. Later, iOS only returns the driver's answer. */
export async function requestNotifications(): Promise<void> {
  await requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true } });
}
