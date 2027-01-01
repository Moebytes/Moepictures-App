#import <React/RCTBridgeModule.h>

@interface RCT_EXTERN_MODULE(AppAttest, NSObject)

RCT_EXTERN_METHOD(attest:(NSString *)challenge
                  keyID:(NSString *)keyID
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)

@end
