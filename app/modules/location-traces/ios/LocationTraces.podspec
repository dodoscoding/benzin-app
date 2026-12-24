Pod::Spec.new do |s|
  s.name           = 'LocationTraces'
  s.version        = '1.0.0'
  s.summary        = "Removes old positions from the location library's files"
  s.license        = { :type => 'Proprietary', :file => '../../../../LICENSE' }
  s.author         = 'FueLLog'
  s.homepage       = 'https://github.com/dodoscoding/benzin-app'
  s.source         = { :path => '.' }
  s.platform       = :ios, '15.1'
  s.swift_version  = '5.9'
  s.static_framework = true
  s.source_files   = '**/*.swift'
  # iOS's own SQLite, which the location library uses. expo-sqlite bundles another copy, and two
  # copies on one file can corrupt it.
  s.libraries      = 'sqlite3'
  s.dependency 'ExpoModulesCore'
  # The location library's native part, whose version react-native-background-geolocation chooses.
  s.dependency 'TSLocationManager'
end
