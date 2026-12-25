Pod::Spec.new do |s|
  s.name           = 'ObdBluetooth'
  s.version        = '1.0.0'
  s.summary        = 'Talks to a Bluetooth LE OBD-II adapter'
  s.license        = { :type => 'Proprietary', :file => '../../../../LICENSE' }
  s.author         = 'FueLLog'
  s.homepage       = 'https://github.com/dodoscoding/benzin-app'
  s.source         = { :path => '.' }
  s.platform       = :ios, '15.1'
  s.swift_version  = '5.9'
  s.static_framework = true
  s.source_files   = '**/*.swift'
  s.frameworks     = 'CoreBluetooth'
  s.dependency 'ExpoModulesCore'
end
