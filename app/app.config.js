const { existsSync, readFileSync } = require('node:fs');
const { homedir } = require('node:os');
const { join } = require('node:path');
const plist = require('@expo/plist').default;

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
 * The Firebase project that carries shared cars between phones, from the file that Firebase gives for
 * an iOS app. It holds no secret: the database's rules (firebase/database.rules.json) decide who may
 * read a car. Without the file a shared car only goes as a file.
 */
function sharing() {
  const file = join(homedir(), '.fuellog', 'GoogleService-Info.plist');
  if (!existsSync(file)) return null;
  const { DATABASE_URL: url, API_KEY: key } = plist.parse(readFileSync(file, 'utf8'));
  if (!url || !key)
    throw new Error(`${file} has no DATABASE_URL. Create the Realtime Database, then download it again.`);
  return { url, key };
}

/**
 * app.json, which a tester can install next to the released app or over an earlier test build:
 * BENZIN_APP_ID takes the place of the bundle identifier and BENZIN_APP_NAME that of the name.
 */
module.exports = ({ config }) => {
  const id = process.env.BENZIN_APP_ID;
  const name = process.env.BENZIN_APP_NAME;
  const key = googleMapsKey();
  const shared = sharing();
  return {
    ...config,
    ...(shared && { extra: { ...config.extra, sharing: shared } }),
    ...(name && { name }),
    ios: { ...config.ios, ...(id && { bundleIdentifier: id }) },
    plugins: [
      ...(config.plugins ?? []),
      ...(key ? [['react-native-maps', { iosGoogleMapsApiKey: key }]] : []),
    ],
  };
};
