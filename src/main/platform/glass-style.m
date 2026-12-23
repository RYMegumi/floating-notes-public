#import <AppKit/AppKit.h>
#include <node_api.h>

// The existing addon installs one NSGlassEffectView behind the web contents.
// Switch its public AppKit style in place, keeping the native mask and shadow.
static napi_value setClear(napi_env env, napi_callback_info info) {
  napi_value args[2], result;
  size_t count = 2, length = 0;
  void *bytes = NULL;
  bool clear = false;
  if (napi_get_cb_info(env, info, &count, args, NULL, NULL) != napi_ok || count != 2 ||
      napi_get_buffer_info(env, args[0], &bytes, &length) != napi_ok || length != sizeof(NSView *) ||
      napi_get_value_bool(env, args[1], &clear) != napi_ok || ![NSThread isMainThread]) {
    napi_throw_type_error(env, NULL, "Expected a native window handle and a boolean on the main thread");
    return NULL;
  }

  NSView *root = *(NSView **)bytes;
  NSGlassEffectViewStyle style = clear ? NSGlassEffectViewStyleClear : NSGlassEffectViewStyleRegular;
  bool applied = false;
  for (NSView *view in root.subviews) {
    if (![view isKindOfClass:NSGlassEffectView.class]) continue;
    NSGlassEffectView *glass = (NSGlassEffectView *)view;
    if (glass.style != style) glass.style = style;
    applied = glass.style == style;
    break;
  }
  napi_get_boolean(env, applied, &result);
  return result;
}

NAPI_MODULE_INIT() {
  napi_value setter;
  napi_create_function(env, "setClear", NAPI_AUTO_LENGTH, setClear, NULL, &setter);
  return setter;
}
