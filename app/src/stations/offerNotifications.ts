import { Alert } from 'react-native';
import { db } from '../db/database';
import { requestNotifications } from './notifications';

const logFailure = (error: unknown) => console.error('Offering notifications failed', error);

function rememberAnswer() {
  db.runSync('INSERT OR IGNORE INTO notification_offer (id) VALUES (1)');
}

function accept() {
  rememberAnswer();
  requestNotifications().catch(logFailure);
}

/**
 * Asks whether to send station questions as notifications, until the driver has answered once.
 * Call after a fill-up typed by hand was saved. That fill-up is safe, so a failure is only logged.
 */
export function offerNotifications(): void {
  try {
    if (db.getFirstSync('SELECT id FROM notification_offer')) return;
    // React Native shows an alert in a window of its own, so the closing form can't take it along.
    Alert.alert('İstasyonda durduğunda sana soralım mı?', undefined, [
      { text: 'Hayır', style: 'cancel', onPress: rememberAnswer },
      { text: 'Evet', onPress: accept },
    ]);
  } catch (error) {
    logFailure(error);
  }
}
