import { registerRootComponent } from 'expo';
import { AppState } from 'react-native';
import App from './App';
import { prepareDriveTest } from './src/driveTest';
import { prepareNotifications } from './src/stations/notifications';
import { startTrackingIfAllowed } from './src/tracking/tracker';

// Outside React, so it also runs when iOS launches the app in the background.
prepareDriveTest().catch((error) => console.error('Tracking setup failed', error));
const startIfAllowed = () =>
  startTrackingIfAllowed().catch((error) => console.error('Tracking not started', error));
startIfAllowed();
// The driver may have allowed "Always" in iOS Settings meanwhile.
AppState.addEventListener('change', (state) => state === 'active' && startIfAllowed());
prepareNotifications();

registerRootComponent(App);
