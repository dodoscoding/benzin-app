import { UIManager } from 'react-native';

/**
 * Whether the app was built with a key for Google's map, see app.config.js. Without one the build
 * leaves Google's map out, and the trips are on Apple's.
 */
export const googleMap = UIManager.hasViewManagerConfig('AIRGoogleMap');
