/**
 * app.json, which a tester can install next to the released app or over an earlier test build:
 * BENZIN_APP_ID takes the place of the bundle identifier and BENZIN_APP_NAME that of the name.
 */
module.exports = ({ config }) => {
  const id = process.env.BENZIN_APP_ID;
  const name = process.env.BENZIN_APP_NAME;
  return {
    ...config,
    ...(name && { name }),
    ios: { ...config.ios, ...(id && { bundleIdentifier: id }) },
  };
};
