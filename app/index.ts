import { registerRootComponent } from 'expo';
import { AppState } from 'react-native';
import App from './App';
import { finishDeletion } from './src/deleteAllData';
import { prepareDriveTest } from './src/driveTest';
import { startDueReminders } from './src/due/reminders';
import { applyLanguage } from './src/i18n/choice';
import { applyAppearance } from './src/screens/appearance';
import { deleteLeftoverExports } from './src/export/exportFile';
import { prepareNotifications } from './src/stations/notifications';
import { startDoorQuestions } from './src/sharedCar/doorQuestions';
import { startSync } from './src/sharedCar/sync';
import { startTrackingIfAllowed } from './src/tracking/tracker';
import { startWidgetUpdates } from './src/widget/updateWidget';

// Outside React, so it also runs when iOS launches the app in the background.
// Before anything else, as the widget and the notifications have texts too.
applyLanguage();
// The widget first, so that a drive recovered by the tracker's setup reaches it.
startWidgetUpdates();
prepareDriveTest().catch((error) => console.error('Tracking setup failed', error));
// Before tracking may start, which waits its turn behind this.
finishDeletion().catch((error) => console.error('Deletion not finished', error));
deleteLeftoverExports();
const startIfAllowed = () =>
  startTrackingIfAllowed().catch((error) => console.error('Tracking not started', error));
startIfAllowed();
// The driver may have allowed "Always" in iOS Settings meanwhile.
AppState.addEventListener('change', (state) => state === 'active' && startIfAllowed());
// Before the first page is drawn, so that it doesn't flash in the phone's own appearance.
applyAppearance();
AppState.addEventListener('change', (state) => state === 'active' && applyAppearance());
prepareNotifications();
startDueReminders();
startDoorQuestions();
startSync();

registerRootComponent(App);
