const { withXcodeProject } = require('expo/config-plugins');

const EXPO_CHECK = 'if [[ \\"$CONFIGURATION\\" = *Debug* ]]; then';
const OUR_CHECK = 'if [[ \\"$CONFIGURATION\\" = *Debug* && -z \\"$EMBED_JS\\" ]]; then';

/** Lets EMBED_JS=1 put the JavaScript inside a debug build, so it runs away from this Mac. */
module.exports = (config) =>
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
