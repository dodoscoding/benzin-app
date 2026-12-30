#import <React/RCTBridgeModule.h>
#import <AVFAudio/AVFAudio.h>
#import <UIKit/UIKit.h>
#import <React/RCTEventEmitter.h>
@interface FuelBridge : RCTEventEmitter <RCTBridgeModule>
@end
@interface BenzinWakeObserver : NSObject
@end
@implementation BenzinWakeObserver
+ (void)load {
  [NSNotificationCenter.defaultCenter addObserverForName:UIApplicationDidFinishLaunchingNotification
      object:nil queue:NSOperationQueue.mainQueue usingBlock:^(NSNotification *note) {
    if (UIApplication.sharedApplication.applicationState == UIApplicationStateBackground) {
      [NSClassFromString(@"FuelSnapshotWriter") performSelector:@selector(backgroundWake)];
    }
  }];
}
@end
@implementation FuelBridge
RCT_EXPORT_MODULE()
RCT_EXPORT_METHOD(routes:(NSString *)value) {
  [NSClassFromString(@"FuelSnapshotWriter") performSelectorOnMainThread:@selector(routes:) withObject:value waitUntilDone:NO];
}
+ (BOOL)requiresMainQueueSetup { return NO; }
- (NSArray<NSString *> *)supportedEvents { return @[@"BenzinAudioRoute", @"BenzinDriveAsked"]; }
- (void)startObserving {
  [NSNotificationCenter.defaultCenter addObserver:self selector:@selector(routeChanged:) name:AVAudioSessionRouteChangeNotification object:nil];
  [NSNotificationCenter.defaultCenter addObserver:self selector:@selector(driveAsked:) name:@"BenzinDriveAsked" object:nil];
}
- (void)stopObserving {
  [NSNotificationCenter.defaultCenter removeObserver:self name:@"BenzinDriveAsked" object:nil];
  [NSNotificationCenter.defaultCenter removeObserver:self name:AVAudioSessionRouteChangeNotification object:nil];
}
- (void)routeChanged:(NSNotification *)note {
  [self sendEventWithName:@"BenzinAudioRoute" body:nil];
}
- (void)driveAsked:(NSNotification *)note {
  [self sendEventWithName:@"BenzinDriveAsked" body:nil];
}
// The car's id, empty when the automation names none, or null when nothing asked for a recording.
RCT_EXPORT_BLOCKING_SYNCHRONOUS_METHOD(driveAsked) {
  return [NSUserDefaults.standardUserDefaults stringForKey:@"driveAsked"] ?: (id)[NSNull null];
}
RCT_EXPORT_METHOD(driveAnswered) {
  [NSUserDefaults.standardUserDefaults removeObjectForKey:@"driveAsked"];
}
RCT_EXPORT_BLOCKING_SYNCHRONOUS_METHOD(shortcutVehicle) {
  Class writer = NSClassFromString(@"FuelSnapshotWriter");
  return [writer performSelector:@selector(shortcutVehicle)] ?: [NSNull null];
}
RCT_EXPORT_METHOD(connected:(NSString *)value) {
  Class writer = NSClassFromString(@"FuelSnapshotWriter");
  [writer performSelectorOnMainThread:@selector(connected:) withObject:value waitUntilDone:NO];
}
RCT_EXPORT_METHOD(language:(NSString *)value) {
  [NSClassFromString(@"FuelSnapshotWriter") performSelectorOnMainThread:@selector(language:) withObject:value waitUntilDone:NO];
}
RCT_EXPORT_METHOD(emptyGarage) {
  [NSClassFromString(@"FuelSnapshotWriter") performSelectorOnMainThread:@selector(emptyGarage) withObject:nil waitUntilDone:NO];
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
