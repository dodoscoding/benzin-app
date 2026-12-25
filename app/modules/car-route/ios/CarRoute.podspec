Pod::Spec.new do |s|
  s.name = 'CarRoute'
  s.version = '1.0.0'
  s.summary = 'Benzin vehicle audio route'
  s.author = 'Benzin'
  s.homepage = 'https://github.com/expo/expo'
  s.license = 'MIT'
  s.source = { :path => '.' }
  s.platform = :ios, '16.4'
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '*.swift'
end
