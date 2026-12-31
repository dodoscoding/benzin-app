import { beforeEach, expect, it, vi } from 'vitest';
import type { NotificationResponse } from 'expo-notifications';

/** The tap that launched the app, and the listener for those that come later. */
let launch: NotificationResponse | null;
let respond: (response: NotificationResponse) => void;
vi.mock('expo-notifications', () => ({
  DEFAULT_ACTION_IDENTIFIER: 'default',
  addNotificationResponseReceivedListener: (listener: typeof respond) => (respond = listener),
  getLastNotificationResponse: () => launch,
  clearLastNotificationResponse: () => (launch = null),
}));

const tap = (identifier: string, data = {}, actionIdentifier = 'default') =>
  ({
    actionIdentifier,
    notification: { request: { identifier, content: { data } } },
  }) as unknown as NotificationResponse;
const QUESTION = tap('station-question-3', { questionId: 3 });
const WHICH_CAR = tap('which-car');
const DUE = tap('due-2-sigorta-2027-03-31-15');

async function start() {
  vi.resetModules();
  const app = await import('./notifications');
  app.prepareNotifications();
  return app;
}

beforeEach(() => {
  launch = null;
});

it.each([
  [QUESTION, { question: 3 }],
  [DUE, { papers: 2 }],
  [WHICH_CAR, { whichCar: true }],
])('keeps the tap that launched the app until the screens are there', async (response, expected) => {
  launch = response;
  const app = await start();
  expect(app.notificationTapWaiting()).toBe(true);
  const heard = vi.fn();
  app.onNotificationTapped(heard)();
  app.onNotificationTapped(heard);
  expect(heard.mock.calls).toEqual([[expected]]);
  expect(app.notificationTapWaiting()).toBe(false);
});

it('passes on each later tap, also a second one for the same car', async () => {
  const app = await start();
  const heard = vi.fn();
  app.onNotificationTapped(heard);
  respond(DUE);
  respond(DUE);
  respond(QUESTION);
  expect(heard.mock.calls).toEqual([[{ papers: 2 }], [{ papers: 2 }], [{ question: 3 }]]);
});

it('takes only a tap on the notification itself, of a kind it knows', async () => {
  const app = await start();
  respond(tap('due-2-sigorta-2027-03-31-15', {}, 'dismiss'));
  respond(tap('station-question-3', { questionId: 3 }, 'dismiss'));
  respond(tap('something-else'));
  expect(app.notificationTapWaiting()).toBe(false);
});
