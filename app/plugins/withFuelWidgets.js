const fs = require('fs');
const path = require('path');
const {
  withDangerousMod,
  withEntitlementsPlist,
  withInfoPlist,
  withXcodeProject,
} = require('expo/config-plugins');
const plist = require('@expo/plist').default;

const TARGET = 'BenzinWidget';
/** Paths from the ios folder. The sources stay where they are, so an edit needs no new prebuild. */
const SOURCES = '../widget-extension/';
const PICTURES = ['../src/screens/cars/', '../src/widget/scenes/'];

const APP_FILES = ['FuelSnapshot.swift', 'FuelBridge.m'];
const WIDGET_FILES = ['FuelSnapshot.swift', 'Sky.swift', 'FuelWidgets.swift'];
/** What iOS itself shows of the widgets, by language. The app gets the same file from Expo. */
const STRINGS = 'Localizable.strings';
const FILE_TYPES = {
  '.swift': 'sourcecode.swift',
  '.m': 'sourcecode.c.objc',
  '.png': 'image.png',
  '.jpg': 'image.jpeg',
};

/** The keychain group in which the app leaves what the widgets show. */
const keyGroup = (config) => `$(AppIdentifierPrefix)${config.ios.bundleIdentifier}.fueldata`;
const appGroup = (config) => `$(AppIdentifierPrefix)${config.ios.bundleIdentifier}`;
const version = (config) => config.ios.version ?? config.version ?? '1.0';
const build = (config) => config.ios.buildNumber ?? '1';

const widgetTexts = (config) =>
  Object.fromEntries(
    Object.entries(config.locales).map(([language, file]) => [
      language,
      JSON.parse(fs.readFileSync(path.join(config.modRequest.projectRoot, file), 'utf8')).ios[
        STRINGS
      ],
    ]),
  );

const withAppPlist = (config) =>
  withInfoPlist(config, (result) => {
    result.modResults.FuelKeyGroup = keyGroup(config);
    result.modResults.NSSupportsLiveActivities = true;
    return result;
  });

const withAppKeychain = (config) =>
  withEntitlementsPlist(config, (result) => {
    // The first group is where the app's other keychain items go, so it stays the app's own.
    result.modResults['keychain-access-groups'] = [appGroup(config), keyGroup(config)];
    return result;
  });

const withWidgetPlists = (config) =>
  withDangerousMod(config, [
    'ios',
    (result) => {
      const folder = path.join(result.modRequest.platformProjectRoot, TARGET);
      fs.mkdirSync(folder, { recursive: true });
      const write = (name, content) =>
        fs.writeFileSync(path.join(folder, name), plist.build(content));
      write('Info.plist', {
        CFBundleDisplayName: config.name,
        CFBundleShortVersionString: version(config),
        CFBundleVersion: build(config),
        FuelKeyGroup: keyGroup(config),
        NSExtension: { NSExtensionPointIdentifier: 'com.apple.widgetkit-extension' },
      });
      write(`${TARGET}.entitlements`, { 'keychain-access-groups': [keyGroup(config)] });
      for (const [language, texts] of Object.entries(widgetTexts(result))) {
        const lines = Object.entries(texts).map(
          ([key, text]) => `${JSON.stringify(key)} = ${JSON.stringify(text)};\n`,
        );
        fs.mkdirSync(path.join(folder, `${language}.lproj`), { recursive: true });
        fs.writeFileSync(path.join(folder, `${language}.lproj`, STRINGS), lines.join(''));
      }
      return result;
    },
  ]);

const withWidgetTarget = (config) =>
  withXcodeProject(config, (result) => {
    const project = result.modResults;
    if (project.pbxTargetByName(TARGET)) return result;
    const { objects } = project.hash.project;
    // Without these sections the app wouldn't wait for the widgets to be built.
    objects.PBXTargetDependency ??= {};
    objects.PBXContainerItemProxy ??= {};

    const app = project.getFirstTarget().uuid;
    const bundleId = `${config.ios.bundleIdentifier}.fuel`;
    // Also puts the widgets inside the app and makes the app depend on them.
    const widgets = project.addTarget(TARGET, 'app_extension', TARGET, bundleId).uuid;
    for (const [type, name] of [
      ['PBXSourcesBuildPhase', 'Sources'],
      ['PBXFrameworksBuildPhase', 'Frameworks'],
      ['PBXResourcesBuildPhase', 'Resources'],
    ])
      project.addBuildPhase([], type, name, widgets);

    const group = project.generateUuid();
    const children = [];
    objects.PBXGroup[group] = { isa: 'PBXGroup', children, name: TARGET, sourceTree: '"<group>"' };
    objects.PBXGroup[`${group}_comment`] = TARGET;
    project.addToPbxGroup(group, project.getFirstProject().firstProject.mainGroup);
    const references = new Map();
    const reference = (file) => {
      const uuid = project.generateUuid();
      const comment = path.basename(file);
      objects.PBXFileReference[uuid] = {
        isa: 'PBXFileReference',
        lastKnownFileType: FILE_TYPES[path.extname(file)],
        name: `"${comment}"`,
        path: `"${file}"`,
        sourceTree: '"<group>"',
      };
      objects.PBXFileReference[`${uuid}_comment`] = comment;
      children.push({ value: uuid, comment });
      return uuid;
    };
    const add = (file, target, type) => {
      if (!references.has(file)) references.set(file, reference(file));
      const phases = objects.PBXNativeTarget[target].buildPhases;
      const phase = phases.find(({ value }) => objects[type][value]);
      if (!phase) throw new Error(`withFuelWidgets: no ${type} in ${target}`);
      const uuid = project.generateUuid();
      const comment = `${path.basename(file)} in ${type === 'PBXSourcesBuildPhase' ? 'Sources' : 'Resources'}`;
      objects.PBXBuildFile[uuid] = {
        isa: 'PBXBuildFile',
        fileRef: references.get(file),
        fileRef_comment: path.basename(file),
      };
      objects.PBXBuildFile[`${uuid}_comment`] = comment;
      objects[type][phase.value].files.push({ value: uuid, comment });
    };
    for (const file of APP_FILES) add(SOURCES + file, app, 'PBXSourcesBuildPhase');
    for (const file of WIDGET_FILES) add(SOURCES + file, widgets, 'PBXSourcesBuildPhase');
    for (const folder of PICTURES) {
      const pictures = fs.readdirSync(path.join(result.modRequest.platformProjectRoot, folder));
      for (const picture of pictures.filter((name) => /\.(png|jpg)$/.test(name)).sort())
        add(folder + picture, widgets, 'PBXResourcesBuildPhase');
    }

    // One file to Xcode, with a version in every language.
    const strings = project.generateUuid();
    const versions = Object.keys(result.locales).map((language) => {
      project.addKnownRegion(language);
      const uuid = project.generateUuid();
      objects.PBXFileReference[uuid] = {
        isa: 'PBXFileReference',
        lastKnownFileType: 'text.plist.strings',
        name: language,
        path: `"${TARGET}/${language}.lproj/${STRINGS}"`,
        sourceTree: '"<group>"',
      };
      objects.PBXFileReference[`${uuid}_comment`] = language;
      return { value: uuid, comment: language };
    });
    objects.PBXVariantGroup ??= {};
    objects.PBXVariantGroup[strings] = {
      isa: 'PBXVariantGroup',
      children: versions,
      name: STRINGS,
      sourceTree: '"<group>"',
    };
    objects.PBXVariantGroup[`${strings}_comment`] = STRINGS;
    children.push({ value: strings, comment: STRINGS });
    references.set(STRINGS, strings);
    add(STRINGS, widgets, 'PBXResourcesBuildPhase');

    const list = objects.PBXNativeTarget[widgets].buildConfigurationList;
    for (const { value } of objects.XCConfigurationList[list].buildConfigurations) {
      const settings = objects.XCBuildConfiguration[value].buildSettings;
      Object.assign(settings, {
        PRODUCT_NAME: TARGET,
        PRODUCT_BUNDLE_IDENTIFIER: `"${bundleId}"`,
        INFOPLIST_FILE: `${TARGET}/Info.plist`,
        GENERATE_INFOPLIST_FILE: 'YES',
        CODE_SIGN_ENTITLEMENTS: `${TARGET}/${TARGET}.entitlements`,
        CODE_SIGN_STYLE: 'Automatic',
        // Choosing a car in a widget needs iOS 17. The app itself runs on older versions.
        IPHONEOS_DEPLOYMENT_TARGET: '17.0',
        TARGETED_DEVICE_FAMILY: '1',
        SWIFT_VERSION: '5.0',
        SWIFT_ACTIVE_COMPILATION_CONDITIONS: '"$(inherited) WIDGET_EXTENSION"',
        APPLICATION_EXTENSION_API_ONLY: 'YES',
        SKIP_INSTALL: 'YES',
        MARKETING_VERSION: version(config),
        CURRENT_PROJECT_VERSION: build(config),
        ...(config.ios.appleTeamId && { DEVELOPMENT_TEAM: config.ios.appleTeamId }),
      });
    }
    return result;
  });

/**
 * Adds the widgets and the drive card of widget-extension to the app: on the Home Screen and the
 * lock screen, for one car each, with the car's garage photo.
 */
module.exports = (config) =>
  withWidgetTarget(withWidgetPlists(withAppKeychain(withAppPlist(config))));
