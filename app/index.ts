import { syncRoute } from './src/vehicle';
import { registerRootComponent } from 'expo';
import App from './App';
import { prepareDriveTest } from './src/driveTest';

// Outside React, so it also runs when iOS launches the app in the background.
syncRoute();
prepareDriveTest().catch((error) =>
  console.error('Tracking setup failed', error),
);

registerRootComponent(App);
