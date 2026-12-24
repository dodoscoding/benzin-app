#import <React/RCTBridgeModule.h>
@interface FuelBridge : NSObject <RCTBridgeModule>
@end
@implementation FuelBridge
RCT_EXPORT_MODULE()
RCT_EXPORT_METHOD(publish:(NSString *)value) {
  Class writer = NSClassFromString(@"FuelSnapshotWriter");
  if (writer) [writer performSelectorOnMainThread:@selector(save:) withObject:value waitUntilDone:NO];
}
@end
