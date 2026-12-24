# Quest and Android XR

## Shipping path

Open the [salon](https://nearbycoder.github.io/stylist-vr/play.html) in a WebXR browser on the device. The host checks `navigator.xr.isSessionSupported('immersive-vr')` and requests the session from the Enter VR gesture. Blood XR handles reference spaces, stereo frame data, controllers, tracked hands when available, optional rendering layers and adaptive resolution. The game also supports a flat presentation with a pointer. Only the immersive route needs a WebXR device.

This is the most direct way to use the entire interface, asset pipeline, local portfolio and styling simulation on all browser targets. The [Android XR web guide](https://developer.android.com/develop/xr/web) and [Meta WebXR overview](https://developers.meta.com/horizon/documentation/web/webxr-overview/) cover the platform APIs. Individual browsers decide which optional features and refresh rates they expose.

## Native evidence

The same Blood source exports `bxr_*` and `salon_*` entry points on Linux and Android. There is no JavaScript implementation of the physical solver or checkout logic to port. The [native check](../native/check.c) registers mesh bounds, supplies two view transforms, requests a real career booking, applies the services and drives 300 synthetic stereo frames. It checks draw packets, field finiteness, a perfect grade, a $107 payment and rejection of a second payment. The C harness uses no graphics context.

Run the checks from the repository root with the pinned Blood compiler. The reproducible Android check uses an x86-64 Linux host with the Android NDK r28c. Set the NDK environment variable to the extracted location.

```sh
npm run test:native
export ANDROID_NDK_HOME="$HOME/Android/Sdk/ndk/28.2.13676358"
npm run test:android
```

[check.mjs](../native/check.mjs) derives the ABI constants from the vendored Blood XR package. It builds `.work/libvelour.so` and runs `.work/check-native` on Linux. In Android mode, the [compiler adapter](../native/cc-android.sh) selects the NDK Clang. The script links `.work/libvelour-android.so` and `.work/check-arm64`, then checks AArch64 ELF headers and a minimum 16 KiB alignment for every load segment. The Linux program ran successfully. Both Android binaries cross-compiled and passed the static checks. They have not run on a physical device here.

With an authorized development device and Android platform tools you can run the native smoke harness over USB. It needs no install or account.

```sh
adb shell mkdir -p /data/local/tmp/velour
adb push .work/libvelour-android.so .work/check-arm64 /data/local/tmp/velour/
adb shell 'cd /data/local/tmp/velour && chmod 755 check-arm64 && LD_LIBRARY_PATH=. ./check-arm64'
```

## OpenXR application work

An installable immersive Android app needs a host beyond the native game library. The natural integration points follow [Android's OpenXR guide](https://developer.android.com/develop/xr/openxr) and [Meta's mobile OpenXR documentation](https://developers.meta.com/horizon/documentation/native/android/mobile-openxr/).

1. Bind Android lifecycle, graphics context, loader and session setup to the OpenXR runtime. Enumerate supported extensions, input profiles, blend modes and refresh rates.
2. Map predicted view and hand poses to the same Blood XR input packet used in [check.c](../native/check.c). Translate tracked grip, aim, select and joints. On tracking loss release held gestures and keep the most recent save.
3. Supply the procedural studio meshes, portrait data, tablet texture and shared shader variants to an OpenGL ES or Vulkan host. Use the instance and draw packets for both eyes. Upload the guide field once per frame.
4. Bind positional effects, haptics, save files, gallery export, permission handling and pause or resume to the platform. Provide a way to import a web backup rather than assuming browser storage is accessible.
5. Test controllers, hand tracking, handover, recenter, thermal load, text and missed-frame tails on Quest 3, Quest 3S and Android XR. Measure at each available refresh rate before making device claims.

The cross-compile establishes a portable game core. Packaging, a native swapchain renderer, store signing and on-device validation remain separate work. There is no APK in this release.
