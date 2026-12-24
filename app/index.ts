import { registerRootComponent } from 'expo';
import App from './App';
import { prepareDriveTest } from './src/driveTest';
import { prepareNotifications } from './src/stations/notifications';
import { startWidgetUpdates } from './src/widget/updateWidget';

// Outside React, so it also runs when iOS launches the app in the background.
// The widget first, so that a drive recovered by the tracker's setup reaches it.
startWidgetUpdates();
prepareDriveTest().catch((error) => console.error('Tracking setup failed', error));
prepareNotifications();

registerRootComponent(App);
