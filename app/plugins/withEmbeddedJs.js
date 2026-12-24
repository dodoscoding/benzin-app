const { withAppDelegate, withXcodeProject } = require('expo/config-plugins');

const EXPO_CHECK = 'if [[ \\"$CONFIGURATION\\" = *Debug* ]]; then';
const OUR_CHECK = 'if [[ \\"$CONFIGURATION\\" = *Debug* && -z \\"$EMBED_JS\\" ]]; then';

const APP_START = '    let delegate = ReactNativeDelegate()\n';
const NO_METRO = `    // A build with its own JavaScript never looks for Metro. In a launch in the background that can
    // take longer than the 10 seconds iOS allows, and iOS then ends the app.
    if Bundle.main.url(forResource: "main", withExtension: "jsbundle") != nil {
      RCTBundleURLProviderAllowPackagerServerAccess(false)
    }
`;

const withoutMetro = (config) =>
  withAppDelegate(config, (result) => {
    const file = result.modResults;
    if (file.contents.includes(NO_METRO)) return result;
    if (!file.contents.includes(APP_START)) {
      throw new Error('withEmbeddedJs: Expo changed its app delegate');
    }
    file.contents = file.contents.replace(APP_START, () => NO_METRO + APP_START);
    return result;
  });

const withJsInDebugBuild = (config) =>
  withXcodeProject(config, (result) => {
    const phases = result.modResults.hash.project.objects.PBXShellScriptBuildPhase;
    const phase = Object.values(phases).find((p) => p.shellScript?.includes('SKIP_BUNDLING=1'));
    if (!phase) throw new Error('withEmbeddedJs: bundling build phase not found');
    if (phase.shellScript.includes('EMBED_JS')) return result;
    if (!phase.shellScript.includes(EXPO_CHECK)) {
      throw new Error('withEmbeddedJs: Expo changed its bundling script');
    }
    phase.shellScript = phase.shellScript.replace(EXPO_CHECK, () => OUR_CHECK);
    return result;
  });

/** Lets EMBED_JS=1 put the JavaScript inside a debug build, so it runs away from this Mac. */
module.exports = (config) => withoutMetro(withJsInDebugBuild(config));
