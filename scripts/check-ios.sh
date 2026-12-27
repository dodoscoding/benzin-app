#!/bin/sh
# Compiles the app and its widgets for the iOS Simulator, so a mistake in Swift or in a plugin shows.
# Needs a Mac with Xcode and CocoaPods. Takes minutes, so it is not part of `npm run check`.
# Arguments are passed on to xcodebuild as build settings.
set -eu
cd "$(dirname "$0")/../app"
export LANG="${LANG:-en_US.UTF-8}"
CI=1 npx expo prebuild --platform ios
workspace=$(echo ios/*.xcworkspace)
xcodebuild -workspace "$workspace" -scheme "$(basename "$workspace" .xcworkspace)" \
  -configuration Debug -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' \
  ARCHS=arm64 CODE_SIGNING_ALLOWED=NO "$@" -quiet build
