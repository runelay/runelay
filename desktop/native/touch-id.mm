#import <AppKit/AppKit.h>
#import <LocalAuthentication/LocalAuthentication.h>
#import <LocalAuthenticationEmbeddedUI/LocalAuthenticationEmbeddedUI.h>
#include <cmath>
#define NAPI_VERSION 8
#include <node_api.h>

@interface RunelayEnclave : NSObject
@property(class, nonatomic, readonly) BOOL available;
+ (SecAccessControlRef)accessControl CF_RETURNS_NOT_RETAINED;
+ (NSArray<NSData *> *)createKey;
+ (BOOL)opens:(NSData *)blob;
+ (NSData *)sign:(NSData *)message blob:(NSData *)blob context:(LAContext *)context;
@end

namespace {

enum class Outcome { Confirmed, Cancelled, Unavailable, Invalid, Failed };

struct Evaluation {
  napi_deferred deferred = nullptr;
  napi_threadsafe_function reply = nullptr;
  Outcome outcome = Outcome::Unavailable;
  bool signing = false;
  NSData *signature = nil;
};

NSView *shownView = nil;
LAContext *shownContext = nil;
id closeObserver = nil;
bool started = false;

bool Supported() {
  if (@available(macOS 12.0, *)) return NSClassFromString(@"LAAuthenticationView") != nil;
  return false;
}

LAContext *CreateContext() {
  LAContext *context = [[LAContext alloc] init];
  context.touchIDAuthenticationAllowableReuseDuration = 0;
  context.localizedFallbackTitle = @"";
  return context;
}

bool HasFinger(LAContext *context) {
  return [context canEvaluatePolicy:LAPolicyDeviceOwnerAuthenticationWithBiometrics error:nil] &&
         context.biometryType == LABiometryTypeTouchID;
}

void Cancel() {
  [shownContext invalidate];
}

void Detach() {
  Cancel();
  [shownView removeFromSuperview];
  if (closeObserver) [NSNotificationCenter.defaultCenter removeObserver:closeObserver];
  shownView = nil;
  shownContext = nil;
  closeObserver = nil;
  started = false;
}

Outcome ReadOutcome(BOOL success, NSError *error) {
  if (success) return Outcome::Confirmed;
  if (![error.domain isEqualToString:LAErrorDomain]) return Outcome::Unavailable;
  switch (error.code) {
    case LAErrorUserCancel:
    case LAErrorAppCancel:
    case LAErrorSystemCancel:
    case LAErrorInvalidContext:
      return Outcome::Cancelled;
    default:
      return Outcome::Unavailable;
  }
}

const char *Name(Outcome outcome) {
  switch (outcome) {
    case Outcome::Confirmed:
      return "confirmed";
    case Outcome::Cancelled:
      return "cancelled";
    case Outcome::Unavailable:
      return "unavailable";
    case Outcome::Invalid:
      return "invalid";
    case Outcome::Failed:
      return "failed";
  }
}

NSData *Fingers() {
  LAContext *context = CreateContext();
  return HasFinger(context) ? context.evaluatedPolicyDomainState : nil;
}

void SetBuffer(napi_env env, napi_value object, const char *name, NSData *data) {
  napi_value value;
  if (!data) {
    napi_get_null(env, &value);
  } else {
    napi_create_buffer_copy(env, data.length, data.bytes, nullptr, &value);
  }
  napi_set_named_property(env, object, name, value);
}

NSData *ReadBuffer(napi_env env, napi_value value) {
  bool isBuffer = false;
  void *bytes = nullptr;
  size_t length = 0;
  if (napi_is_buffer(env, value, &isBuffer) != napi_ok || !isBuffer) return nil;
  if (napi_get_buffer_info(env, value, &bytes, &length) != napi_ok || length == 0) return nil;
  return [NSData dataWithBytes:bytes length:length];
}

NSString *ReadText(napi_env env, napi_value value) {
  size_t length = 0;
  if (napi_get_value_string_utf16(env, value, nullptr, 0, &length) != napi_ok || length == 0) return nil;
  NSMutableData *text = [NSMutableData dataWithLength:(length + 1) * sizeof(char16_t)];
  napi_get_value_string_utf16(env, value, static_cast<char16_t *>(text.mutableBytes), length + 1, &length);
  return [NSString stringWithCharacters:static_cast<const unichar *>(text.bytes) length:length];
}

void Settle(napi_env env, napi_deferred deferred, Outcome outcome, bool signing, NSData *signature) {
  napi_value value, name;
  if (napi_create_string_utf8(env, Name(outcome), NAPI_AUTO_LENGTH, &name) != napi_ok) return;
  if (signing) {
    if (napi_create_object(env, &value) != napi_ok) return;
    napi_set_named_property(env, value, "outcome", name);
    SetBuffer(env, value, "signature", signature);
  }
  napi_resolve_deferred(env, deferred, signing ? value : name);
}

void Reply(napi_env env, napi_value, void *, void *data) {
  Evaluation *evaluation = static_cast<Evaluation *>(data);
  if (env) {
    @autoreleasepool {
      Settle(env, evaluation->deferred, evaluation->outcome, evaluation->signing, evaluation->signature);
    }
  }
  napi_release_threadsafe_function(evaluation->reply, napi_tsfn_release);
  delete evaluation;
}

napi_value Fail(napi_env env, const char *message) {
  napi_throw_error(env, nullptr, message);
  return nullptr;
}

napi_value Available(napi_env env, napi_callback_info) {
  napi_value result;
  @autoreleasepool {
    napi_get_boolean(env, NSThread.isMainThread && Supported() && HasFinger(CreateContext()), &result);
  }
  return result;
}

napi_value Attach(napi_env env, napi_callback_info info) {
  size_t count = 4;
  napi_value arguments[4];
  napi_get_cb_info(env, info, &count, arguments, nullptr, nullptr);
  void *bytes = nullptr;
  size_t length = 0;
  double x, y, size;
  bool isBuffer = false;
  if (count != 4 || napi_is_buffer(env, arguments[0], &isBuffer) != napi_ok || !isBuffer ||
      napi_get_buffer_info(env, arguments[0], &bytes, &length) != napi_ok || length != sizeof(void *) ||
      napi_get_value_double(env, arguments[1], &x) != napi_ok || napi_get_value_double(env, arguments[2], &y) != napi_ok ||
      napi_get_value_double(env, arguments[3], &size) != napi_ok || !std::isfinite(x) || !std::isfinite(y) || !std::isfinite(size) ||
      size <= 0) {
    return Fail(env, "attach expects a window handle, x, y and size");
  }
  if (!NSThread.isMainThread || !Supported()) return Fail(env, "the Touch ID view is not available");
  @autoreleasepool {
    Detach();
    NSView *parent = *reinterpret_cast<NSView *__unsafe_unretained *>(bytes);
    if (!parent.window) return Fail(env, "the window is closed");
    if (@available(macOS 12.0, *)) {
      LAContext *context = CreateContext();
      LAAuthenticationView *view = [[LAAuthenticationView alloc] initWithContext:context controlSize:NSControlSizeLarge];
      const bool flipped = parent.isFlipped;
      view.translatesAutoresizingMaskIntoConstraints = YES;
      view.frame = NSMakeRect(x, flipped ? y : NSHeight(parent.bounds) - y - size, size, size);
      view.autoresizingMask = NSViewMinXMargin | (flipped ? NSViewMinYMargin : NSViewMaxYMargin);
      [parent addSubview:view positioned:NSWindowAbove relativeTo:nil];
      closeObserver = [NSNotificationCenter.defaultCenter addObserverForName:NSWindowWillCloseNotification
                                                                      object:parent.window
                                                                       queue:nil
                                                                  usingBlock:^(NSNotification *) {
                                                                    Detach();
                                                                  }];
      shownView = view;
      shownContext = context;
    }
  }
  return nullptr;
}

napi_value Evaluate(napi_env env, NSString *reason, NSData *key, NSData *message) {
  const bool signing = key != nil;
  napi_value promise;
  napi_deferred deferred;
  if (napi_create_promise(env, &deferred, &promise) != napi_ok) return nullptr;
  if (!shownContext || started || !HasFinger(shownContext)) {
    Settle(env, deferred, Outcome::Unavailable, signing, nil);
    return promise;
  }
  if (key && ![RunelayEnclave opens:key]) {
    Settle(env, deferred, Outcome::Invalid, signing, nil);
    return promise;
  }
  Evaluation *evaluation = new Evaluation();
  evaluation->deferred = deferred;
  evaluation->signing = signing;
  napi_value label;
  napi_create_string_utf8(env, "runelay-touch-id", NAPI_AUTO_LENGTH, &label);
  if (napi_create_threadsafe_function(env, nullptr, nullptr, label, 0, 1, nullptr, nullptr, nullptr, Reply, &evaluation->reply) !=
      napi_ok) {
    delete evaluation;
    Settle(env, deferred, Outcome::Unavailable, signing, nil);
    return promise;
  }
  started = true;
  LAContext *context = shownContext;
  void (^reply)(BOOL, NSError *) = ^(BOOL success, NSError *error) {
    evaluation->outcome = ReadOutcome(success, error);
    if (success && key) {
      evaluation->signature = [RunelayEnclave sign:message blob:key context:context];
      if (!evaluation->signature) evaluation->outcome = Outcome::Failed;
    }
    if (napi_call_threadsafe_function(evaluation->reply, evaluation, napi_tsfn_nonblocking) != napi_ok) delete evaluation;
  };
  if (key) {
    [context evaluateAccessControl:[RunelayEnclave accessControl]
                         operation:LAAccessControlOperationUseKeySign
                   localizedReason:reason
                             reply:reply];
  } else {
    [context evaluatePolicy:LAPolicyDeviceOwnerAuthenticationWithBiometrics localizedReason:reason reply:reply];
  }
  return promise;
}

napi_value Start(napi_env env, napi_callback_info info) {
  size_t count = 1;
  napi_value argument;
  napi_get_cb_info(env, info, &count, &argument, nullptr, nullptr);
  @autoreleasepool {
    NSString *reason = count == 1 ? ReadText(env, argument) : nil;
    return reason ? Evaluate(env, reason, nil, nil) : Fail(env, "start expects a reason");
  }
}

napi_value Sign(napi_env env, napi_callback_info info) {
  size_t count = 3;
  napi_value arguments[3];
  napi_get_cb_info(env, info, &count, arguments, nullptr, nullptr);
  @autoreleasepool {
    NSString *reason = count == 3 ? ReadText(env, arguments[0]) : nil;
    NSData *key = count == 3 ? ReadBuffer(env, arguments[1]) : nil;
    NSData *message = count == 3 ? ReadBuffer(env, arguments[2]) : nil;
    if (!reason || !key || !message) return Fail(env, "sign expects a reason, a key and a message");
    return Evaluate(env, reason, key, message);
  }
}

napi_value CanSign(napi_env env, napi_callback_info) {
  napi_value result;
  @autoreleasepool {
    napi_get_boolean(env, NSThread.isMainThread && Supported() && RunelayEnclave.available && HasFinger(CreateContext()), &result);
  }
  return result;
}

napi_value CreateKey(napi_env env, napi_callback_info) {
  @autoreleasepool {
    NSData *fingers = Fingers();
    NSArray<NSData *> *created = fingers ? [RunelayEnclave createKey] : nil;
    if (created.count != 2) return Fail(env, "the Secure Enclave did not create a key");
    napi_value result;
    if (napi_create_object(env, &result) != napi_ok) return nullptr;
    SetBuffer(env, result, "key", created[0]);
    SetBuffer(env, result, "publicKey", created[1]);
    SetBuffer(env, result, "fingers", fingers);
    return result;
  }
}

napi_value CurrentFingers(napi_env env, napi_callback_info) {
  @autoreleasepool {
    napi_value result;
    NSData *fingers = Fingers();
    if (!fingers) {
      napi_get_null(env, &result);
    } else {
      napi_create_buffer_copy(env, fingers.length, fingers.bytes, nullptr, &result);
    }
    return result;
  }
}

napi_value CancelEvaluation(napi_env, napi_callback_info) {
  Cancel();
  return nullptr;
}

napi_value DetachView(napi_env, napi_callback_info) {
  @autoreleasepool {
    Detach();
  }
  return nullptr;
}

}

NAPI_MODULE_INIT() {
  const napi_property_descriptor methods[] = {
      {"available", nullptr, Available, nullptr, nullptr, nullptr, napi_enumerable, nullptr},
      {"attach", nullptr, Attach, nullptr, nullptr, nullptr, napi_enumerable, nullptr},
      {"start", nullptr, Start, nullptr, nullptr, nullptr, napi_enumerable, nullptr},
      {"canSign", nullptr, CanSign, nullptr, nullptr, nullptr, napi_enumerable, nullptr},
      {"createKey", nullptr, CreateKey, nullptr, nullptr, nullptr, napi_enumerable, nullptr},
      {"fingers", nullptr, CurrentFingers, nullptr, nullptr, nullptr, napi_enumerable, nullptr},
      {"sign", nullptr, Sign, nullptr, nullptr, nullptr, napi_enumerable, nullptr},
      {"cancel", nullptr, CancelEvaluation, nullptr, nullptr, nullptr, napi_enumerable, nullptr},
      {"detach", nullptr, DetachView, nullptr, nullptr, nullptr, napi_enumerable, nullptr},
  };
  napi_define_properties(env, exports, sizeof(methods) / sizeof(methods[0]), methods);
  napi_add_env_cleanup_hook(env, [](void *) { Detach(); }, nullptr);
  return exports;
}
