#!/usr/bin/env bash
# Manual APK build (no Gradle network needed): aapt2 + kotlinc + d8 + apksigner.
# The Gradle/Android Studio build also works normally on a dev machine.
set -euo pipefail
cd "$(dirname "$0")"
export JAVA_HOME="${JAVA_HOME:-$HOME/workspace/tools/jdk17}"; export PATH="$JAVA_HOME/bin:$PATH"
SDK="${ANDROID_HOME:-$HOME/workspace/tools/android-sdk}"
BT="$SDK/build-tools/34.0.0"
ANDROID_JAR="$SDK/platforms/android-34/android.jar"
KOTLINC="$HOME/workspace/tools/kotlinc/bin/kotlinc"
KOTLIN_LIB="$HOME/workspace/tools/kotlinc/lib/kotlin-stdlib.jar"
OUT=build/manual
rm -rf "$OUT"; mkdir -p "$OUT/gen" "$OUT/classes" "$OUT/dex"

echo "== aapt2 compile/link =="
"$BT/aapt2" compile --dir app/src/main/res -o "$OUT/res.zip"
"$BT/aapt2" link -o "$OUT/base.apk" -I "$ANDROID_JAR" \
  --manifest app/src/main/AndroidManifest.xml \
  --java "$OUT/gen" --min-sdk-version 29 --target-sdk-version 34 \
  "$OUT/res.zip"

echo "== kotlinc =="
"$KOTLINC" -classpath "$ANDROID_JAR" -jvm-target 17 -nowarn \
  -d "$OUT/classes.jar" \
  app/src/main/java/com/amit/audio8d/*.kt \
  "$OUT/gen/com/amit/audio8d/R.java"

echo "== d8 =="
"$BT/d8" --lib "$ANDROID_JAR" --min-api 29 --output "$OUT/dex" \
  "$OUT/classes.jar" "$KOTLIN_LIB"

build_variant() {
  local name="$1" keystore="$2" alias="$3" pass="$4"
  cp "$OUT/base.apk" "$OUT/$name-unsigned.apk"
  (cd "$OUT/dex" && zip -q "../$name-unsigned.apk" classes.dex)
  "$BT/zipalign" -f 4 "$OUT/$name-unsigned.apk" "$OUT/$name-aligned.apk"
  "$BT/apksigner" sign --ks "$keystore" --ks-key-alias "$alias" \
    --ks-pass "pass:$pass" --key-pass "pass:$pass" \
    --out "$OUT/$name.apk" "$OUT/$name-aligned.apk"
  "$BT/apksigner" verify --verbose "$OUT/$name.apk" | head -3
  ls -lh "$OUT/$name.apk"
}

echo "== debug APK =="
if [ ! -f keystore/debug.jks ]; then
  "$JAVA_HOME/bin/keytool" -genkeypair -keystore keystore/debug.jks -alias androiddebugkey \
    -keyalg RSA -keysize 2048 -validity 10000 -storepass android -keypass android \
    -dname "CN=Android Debug,O=Android,C=US" >/dev/null 2>&1
fi
build_variant debug keystore/debug.jks androiddebugkey android

echo "== release APK =="
build_variant release keystore/8d-audio-engine.jks 8d-audio-engine amit8d2026
echo "DONE"
