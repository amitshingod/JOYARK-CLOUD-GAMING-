# Test Report — 8D Audio Engine

Date: 2026-12-24. Built on Linux VM (JDK 17 Temurin, Android SDK 34,
build-tools 34.0.0, Kotlin 2.0.20).

## What was actually tested

| Test | Result |
|---|---|
| Kotlin compile of full app (kotlinc, android.jar API 34) | PASS, no errors |
| Resource compile/link (aapt2) | PASS |
| DEX conversion (d8, min-api 29) | PASS (metadata warnings only: d8 older than Kotlin 2.0.20) |
| Debug APK sign + `apksigner verify` | PASS (v3 scheme, 1 signer) |
| Release APK sign + `apksigner verify` | PASS (v3 scheme, 1 signer) |
| `aapt2 dump badging` | package com.amit.audio8d, minSdk 29, targetSdk 34, permissions present |
| DSP unit tests (JUnit, JVM) | **6/6 PASS** — equal-power pan center/hard L/R, Left-to-Right energy movement, 360° bounded non-silent output, zero-intensity passthrough, soft-clip limiter |

APK size: ~705 KB each (debug and release).

## What was NOT tested (honest)

- **No physical device or emulator was available.** On-device behaviour —
  capture, Bluetooth routing, latency, battery — is untested.
- **YouTube Music compatibility: NOT tested and NOT claimed.** Android
  playback capture only works if the source app allows it
  (`allowAudioPlaybackCapture`). YouTube Music may block capture; if so the
  effect path receives silence and the app shows a status message. Test on
  the phone: start capture mode, play YouTube Music, listen. The local-file
  mode works regardless and proves the DSP.
- Gradle build could not download dependencies in the build VM (Java
  network egress blocked there), so APKs were built with the manual
  aapt2/kotlinc/d8/apksigner pipeline (`build-apk.sh`). The Gradle project
  (wrapper 8.9, AGP 8.5.2, Kotlin 2.0.20) is complete and should build in
  Android Studio on a normal machine — that path is untested here.

## Known limitations

- Capture mode: original app audio also keeps playing (Android cannot mute
  another app). Effect audio is added on top.
- 360° mode is a binaural-style simulation (ILD + ITD + rear attenuation),
  not HRTF convolution. Best on headphones.
- Capture sample rate fixed at 48 kHz stereo float PCM.

## v1.1 echo-loop fix (2026-12-24)
- On-device bug reported by Amit: audio line repeated 20-25x, continued after pausing source.
- Root cause: self-capture feedback (own USAGE_MEDIA AudioTrack output re-captured by
  AudioPlaybackCapture matching USAGE_MEDIA, looped through DSP).
- Fix: excludeUid(Process.myUid()) on capture config + ALLOW_CAPTURE_BY_NONE on output
  AudioTrack attributes + silence-triggered output flush. Removed USAGE_UNKNOWN matching.
- Verified: APKs rebuilt (versionCode 2 / 1.1), apksigner verify PASS (v3), dex contains
  excludeUid + setAllowedCapturePolicy. Final proof requires Amit's on-device retest.
