#import <React/RCTBridgeModule.h>
#import <AVFAudio/AVFAudio.h>
#import <React/RCTEventEmitter.h>
@interface FuelBridge : RCTEventEmitter <RCTBridgeModule>
@end
@implementation FuelBridge
RCT_EXPORT_MODULE()
+ (BOOL)requiresMainQueueSetup { return NO; }
- (NSArray<NSString *> *)supportedEvents { return @[@"BenzinAudioRoute"]; }
- (void)startObserving {
  [NSNotificationCenter.defaultCenter addObserver:self selector:@selector(routeChanged:) name:AVAudioSessionRouteChangeNotification object:nil];
}
- (void)stopObserving {
  [NSNotificationCenter.defaultCenter removeObserver:self name:AVAudioSessionRouteChangeNotification object:nil];
}
- (void)routeChanged:(NSNotification *)note {
  [self sendEventWithName:@"BenzinAudioRoute" body:nil];
}
RCT_EXPORT_BLOCKING_SYNCHRONOUS_METHOD(shortcutVehicle) {
  Class writer = NSClassFromString(@"FuelSnapshotWriter");
  return [writer performSelector:@selector(shortcutVehicle)] ?: [NSNull null];
}
RCT_EXPORT_METHOD(connected:(NSString *)value) {
  Class writer = NSClassFromString(@"FuelSnapshotWriter");
  [writer performSelectorOnMainThread:@selector(connected:) withObject:value waitUntilDone:NO];
}
RCT_EXPORT_METHOD(activate:(NSString *)value) {
  Class writer = NSClassFromString(@"FuelSnapshotWriter");
  if (writer) [writer performSelectorOnMainThread:@selector(activate:) withObject:value waitUntilDone:NO];
}
// Observe the system's active output only. Never activate audio or request a microphone.
RCT_EXPORT_BLOCKING_SYNCHRONOUS_METHOD(route) {
  for (AVAudioSessionPortDescription *port in AVAudioSession.sharedInstance.currentRoute.outputs) {
    if ([port.portType isEqualToString:AVAudioSessionPortUSBAudio] ||
        [port.portType isEqualToString:AVAudioSessionPortCarAudio] ||
        [port.portType isEqualToString:AVAudioSessionPortBluetoothA2DP] ||
        [port.portType isEqualToString:AVAudioSessionPortBluetoothHFP] ||
        [port.portType isEqualToString:AVAudioSessionPortBluetoothLE]) {
      if (port.UID.length) return @{@"uid":port.UID, @"name":port.portName};
    }
  }
  return [NSNull null];
}
RCT_EXPORT_METHOD(publish:(NSString *)value) {
  Class writer = NSClassFromString(@"FuelSnapshotWriter");
  if (writer) [writer performSelectorOnMainThread:@selector(save:) withObject:value waitUntilDone:NO];
}
@end
