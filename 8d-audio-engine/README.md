# 8D Audio Engine

Native Android app (Kotlin, min Android 10 / API 29) that applies real-time
8D audio effects with two modes:

1. **360° Spatial Audio** — rotating binaural-style source: interaural level
   difference (equal-power pan by azimuth) + interaural time difference
   (fractional delay line per ear, max ~0.7 ms) + rear attenuation.
2. **Left-to-Right** — smooth equal-power stereo panning (sine LFO).

Both modes have **Intensity** and **Speed** sliders. UI is dark AMOLED
(#050505) with mint (#2EE59D) accents. No emoji icons.

## Audio sources

- **Biji app nu music (playback capture):** Uses Android's
  `AudioPlaybackCapture` API (MediaProjection consent). Captured PCM is
  processed through the DSP and played via a low-latency `AudioTrack`.
  - **Important:** source apps can opt out of capture
    (`allowAudioPlaybackCapture="false"`). YouTube Music compatibility is
    **not guaranteed and was not tested** (no device available during
    development). If an app blocks capture, you will hear silence from the
    effect path; the app detects sustained silence and shows a status
    message instead of pretending it works.
  - Android does not let one app mute another app, so the original audio
    also keeps playing. This is an inherent limitation of the capture
    approach.
  - The microphone is never used as a substitute.
- **Mari file (local file):** Pick any audio file (MP3/AAC/FLAC/WAV/OGG as
  supported by MediaCodec); it is decoded, processed through the same DSP,
  and played. This mode definitely works and is the best way to test the
  effect. The file loops until you stop.

## Install

Download `8D-Audio-Engine-release.apk` from the landing page and install it
(allow "install unknown apps" for your browser/file manager). Android 10+
required. Headphones (Bluetooth or wired) strongly recommended — the 8D
effect needs stereo separation.

## Use

1. Connect Bluetooth headphones (status shows in the app).
2. Choose mode: 360° Spatial or Left-to-Right.
3. Choose source: other app's music, or your file.
4. Set Intensity and Speed.
5. Tap **Start karo**, grant permissions + capture consent if asked.
6. For capture mode, play music in the other app. Stop from the app or the
   notification (**Bandh karo**).

## Build

Android Studio: open this folder, let Gradle sync (Gradle 8.9, AGP 8.5.2,
Kotlin 2.0.20), run/build normally.

Manual build without Gradle network access:

```bash
./build-apk.sh   # aapt2 + kotlinc + d8 + apksigner
```

## Signing

Release keystore: `keystore/8d-audio-engine.jks`
- Alias: `8d-audio-engine`
- Store/key password: `amit8d2026`

Keep this keystore safe — future updates must be signed with the same key.

## Architecture

- `DspEngine.kt` — pure-Kotlin DSP (unit-tested on JVM).
- `AudioEngineService.kt` — foreground service (mediaProjection /
  mediaPlayback types), capture + file pipelines, audio focus, Bluetooth
  device callback, persistent notification with stop action.
- `MainActivity.kt` — programmatic Views UI, permission + MediaProjection
  consent flow, SAF file picker.

DSP runs in Kotlin on a dedicated max-priority thread with float PCM;
Oboe/NDK was not used because the Kotlin pipeline meets the latency needs
here and keeps the build reliable. Documented honestly rather than claimed.

## Support

YouTube: https://youtube.com/@oneshot_ytss
Instagram: https://www.instagram.com/amit.shingad
Telegram: https://t.me/ai_to_make_master

## v1.1 — Echo/repeat loop fix (2026-12-24)
Bug found by Amit on-device: one line of audio repeated 20-25 times, even after pausing the source.
Root cause: feedback loop — the app's own processed AudioTrack output (USAGE_MEDIA) was being
re-captured by AudioPlaybackCapture (which matched USAGE_MEDIA) and looped through the DSP again.
Fix (belt-and-suspenders):
1. Capture config now calls `excludeUid(Process.myUid())` — own app output is never captured.
2. Output AudioTrack attributes set `setAllowedCapturePolicy(ALLOW_CAPTURE_BY_NONE)` — own output
   cannot be captured by anyone, including ourselves.
3. Safety: when input is silent for >0.5s (source paused), output buffer is flushed so repeats die immediately.
Local file mode never had this bug (no capture involved).
