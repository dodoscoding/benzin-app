const { existsSync, readFileSync } = require('node:fs');
const { homedir } = require('node:os');
const { join } = require('node:path');

/**
 * The key for Google's map in the trips. It is in the home folder, so that it is never committed and
 * serves every copy of this repository. Without the file the trips are on Apple's map.
 */
function googleMapsKey() {
  const file = join(homedir(), '.fuellog', 'google-maps.key');
  if (!existsSync(file)) return null;
  const key = readFileSync(file, 'utf8').trim();
  // The message leaves the text out, as it may be most of a key.
  if (!/^[\w.-]{20,}$/.test(key))
    throw new Error(`${file} must hold the API key and nothing else.`);
  return key;
}

/**
 * app.json, which a tester can install next to the released app or over an earlier test build:
 * BENZIN_APP_ID takes the place of the bundle identifier and BENZIN_APP_NAME that of the name.
 */
module.exports = ({ config }) => {
  const id = process.env.BENZIN_APP_ID;
  const name = process.env.BENZIN_APP_NAME;
  const key = googleMapsKey();
  return {
    ...config,
    ...(name && { name }),
    ios: { ...config.ios, ...(id && { bundleIdentifier: id }) },
    plugins: [
      ...(config.plugins ?? []),
      ...(key ? [['react-native-maps', { iosGoogleMapsApiKey: key }]] : []),
    ],
  };
};
