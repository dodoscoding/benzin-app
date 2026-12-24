# Run from the local iOS test project without the Expo extension.
require 'xcodeproj'
require 'fileutils'
p = Xcodeproj::Project.open('Benzin.xcodeproj')
app = p.targets.first
abort 'Use only on the test project without a widget' unless p.targets.size == 1
id = app.build_configurations.first.build_settings['PRODUCT_BUNDLE_IDENTIFIER']
abort 'Test bundle only' unless id.end_with?('.garage55')
ext = p.new_target(:app_extension,'BenzinWidget',:ios,'17.0')
app.add_dependency(ext)
phase = app.new_copy_files_build_phase('Embed App Extensions')
phase.dst_subfolder_spec = '13'
phase.add_file_reference(ext.product_reference)
group = p.main_group.new_group('TestWidget','../test-widget')
%w[FuelSnapshot.swift FuelBridge.m TestWidget.swift].each do |file|
 ref = group.new_file(file)
 app.source_build_phase.add_file_reference(ref) unless file=='TestWidget.swift'
 ext.source_build_phase.add_file_reference(ref) unless file=='FuelBridge.m'
end
key = '$(AppIdentifierPrefix)'+id+'.fueldata'
ent = Xcodeproj::Plist.read_from_path('Benzin/Benzin.entitlements')
ent['keychain-access-groups']=['$(AppIdentifierPrefix)'+id,key]
Xcodeproj::Plist.write_to_path(ent,'Benzin/Benzin.entitlements')
Xcodeproj::Plist.write_to_path({'keychain-access-groups'=>[key]},'Widget.entitlements')
['Benzin/Info.plist','WidgetInfo.plist'].each do |file|
 plist = Xcodeproj::Plist.read_from_path(file=='WidgetInfo.plist' ? 'ExpoWidgetsTarget/Info.plist' : file)
 plist['FuelKeyGroup']=key
 plist['CFBundleDisplayName']='Benzin Test' if file=='WidgetInfo.plist'
 Xcodeproj::Plist.write_to_path(plist,file)
end
ext.build_configurations.each do |cfg|
 cfg.build_settings.merge!({'PRODUCT_NAME'=>'BenzinWidget','PRODUCT_BUNDLE_IDENTIFIER'=>id+'.fuel','CODE_SIGN_STYLE'=>'Automatic','CODE_SIGN_ENTITLEMENTS'=>'Widget.entitlements','INFOPLIST_FILE'=>'WidgetInfo.plist','GENERATE_INFOPLIST_FILE'=>'YES','SKIP_INSTALL'=>'YES','APPLICATION_EXTENSION_API_ONLY'=>'YES','SWIFT_VERSION'=>'5.0','SWIFT_ACTIVE_COMPILATION_CONDITIONS'=>'$(inherited) WIDGET_EXTENSION','TARGETED_DEVICE_FAMILY'=>'1','CURRENT_PROJECT_VERSION'=>'1','MARKETING_VERSION'=>'0.1.0'})
end
cars = p.main_group.new_group('WidgetCars','../src/screens/cars')
%w[sedan hatchback suv].each do |body|
 ext.resources_build_phase.add_file_reference(cars.new_file(body+'.png'))
end
gauges = p.main_group.new_group('FuelGauges','../src/widget/cars')
Dir.glob('../src/widget/cars/*.png').sort.each do |file|
 ext.resources_build_phase.add_file_reference(gauges.new_file(File.basename(file)))
end
p.save
