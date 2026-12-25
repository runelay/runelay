#import <AppKit/AppKit.h>
#import <LocalAuthentication/LocalAuthentication.h>
#import <LocalAuthenticationEmbeddedUI/LocalAuthenticationEmbeddedUI.h>
#include <cmath>
#define NAPI_VERSION 8
#include <node_api.h>

namespace {

enum class Outcome { Confirmed, Cancelled, Unavailable };

struct Evaluation {
  napi_deferred deferred = nullptr;
  napi_threadsafe_function reply = nullptr;
  Outcome outcome = Outcome::Unavailable;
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
  }
}

void Settle(napi_env env, napi_deferred deferred, Outcome outcome) {
  napi_value value;
  if (napi_create_string_utf8(env, Name(outcome), NAPI_AUTO_LENGTH, &value) == napi_ok) napi_resolve_deferred(env, deferred, value);
}

void Reply(napi_env env, napi_value, void *, void *data) {
  Evaluation *evaluation = static_cast<Evaluation *>(data);
  if (env) Settle(env, evaluation->deferred, evaluation->outcome);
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

napi_value Start(napi_env env, napi_callback_info info) {
  size_t count = 1;
  napi_value argument;
  napi_get_cb_info(env, info, &count, &argument, nullptr, nullptr);
  size_t length = 0;
  if (count != 1 || napi_get_value_string_utf16(env, argument, nullptr, 0, &length) != napi_ok || length == 0) {
    return Fail(env, "start expects a reason");
  }
  @autoreleasepool {
    NSMutableData *text = [NSMutableData dataWithLength:(length + 1) * sizeof(char16_t)];
    napi_get_value_string_utf16(env, argument, static_cast<char16_t *>(text.mutableBytes), length + 1, &length);
    NSString *reason = [NSString stringWithCharacters:static_cast<const unichar *>(text.bytes) length:length];
    napi_value promise;
    napi_deferred deferred;
    if (napi_create_promise(env, &deferred, &promise) != napi_ok) return nullptr;
    if (!shownContext || started || !HasFinger(shownContext)) {
      Settle(env, deferred, Outcome::Unavailable);
      return promise;
    }
    Evaluation *evaluation = new Evaluation();
    evaluation->deferred = deferred;
    napi_value label;
    napi_create_string_utf8(env, "runelay-touch-id", NAPI_AUTO_LENGTH, &label);
    if (napi_create_threadsafe_function(env, nullptr, nullptr, label, 0, 1, nullptr, nullptr, nullptr, Reply, &evaluation->reply) !=
        napi_ok) {
      delete evaluation;
      Settle(env, deferred, Outcome::Unavailable);
      return promise;
    }
    started = true;
    [shownContext evaluatePolicy:LAPolicyDeviceOwnerAuthenticationWithBiometrics
                 localizedReason:reason
                           reply:^(BOOL success, NSError *error) {
                             evaluation->outcome = ReadOutcome(success, error);
                             if (napi_call_threadsafe_function(evaluation->reply, evaluation, napi_tsfn_nonblocking) != napi_ok) {
                               delete evaluation;
                             }
                           }];
    return promise;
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
      {"cancel", nullptr, CancelEvaluation, nullptr, nullptr, nullptr, napi_enumerable, nullptr},
      {"detach", nullptr, DetachView, nullptr, nullptr, nullptr, napi_enumerable, nullptr},
  };
  napi_define_properties(env, exports, sizeof(methods) / sizeof(methods[0]), methods);
  napi_add_env_cleanup_hook(env, [](void *) { Detach(); }, nullptr);
  return exports;
}
