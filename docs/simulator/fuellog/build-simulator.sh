#!/bin/bash
set -euo pipefail
root=${1:?FueLLog çalışma ağacının dizinini belirtin}
sim=${2:?Açık simülatörün UDID değerini belirtin}
cd "$root/app/ios"
derived="${DERIVED_DATA_PATH:-$HOME/Library/Developer/Xcode/DerivedData/FueLLogLocal}"
# Xcode embeds simulated Keychain entitlements during a signed simulator build.
xcodebuild -workspace Benzin.xcworkspace -scheme Benzin -configuration Debug \
  -destination "platform=iOS Simulator,id=$sim" -derivedDataPath "$derived" \
  SKIP_BUNDLING=1 COMPILER_INDEX_STORE_ENABLE=NO ONLY_ACTIVE_ARCH=YES -jobs 6 build
app="$derived/Build/Products/Debug-iphonesimulator/Benzin.app"
bundle=$(plutil -extract CFBundleIdentifier raw "$app/Info.plist")
xcrun simctl install "$sim" "$app"
xcrun simctl launch --terminate-running-process "$sim" "$bundle" -FueLLogTest local
