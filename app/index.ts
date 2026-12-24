import { registerRootComponent } from 'expo';
import App from './App';
import { prepareDriveTest } from './src/driveTest';
import { prepareNotifications } from './src/stations/notifications';

// Outside React, so it also runs when iOS launches the app in the background.
prepareDriveTest().catch((error) => console.error('Tracking setup failed', error));
prepareNotifications();

registerRootComponent(App);
