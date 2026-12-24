#import <React/RCTBridgeModule.h>
#import <AVFAudio/AVFAudio.h>
@interface FuelBridge : NSObject <RCTBridgeModule>
@end
@implementation FuelBridge
RCT_EXPORT_MODULE()
// Observe the system's active output only. Never activate audio or request a microphone.
RCT_EXPORT_BLOCKING_SYNCHRONOUS_METHOD(route) {
  for (AVAudioSessionPortDescription *port in AVAudioSession.sharedInstance.currentRoute.outputs) {
    if ([port.portType isEqualToString:AVAudioSessionPortCarAudio] ||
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
