#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ANDROID_HOME="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Library/Android/sdk}}"
APKSIGNER="$ANDROID_HOME/build-tools/36.0.0/apksigner"
KEYSTORE="${RELEASE_KEYSTORE:-$HOME/.android/oliveplex-release.jks}"
KEY_ALIAS="${RELEASE_KEY_ALIAS:-oliveplex}"
DEVICE_SERIAL="${1:-${ANDROID_SERIAL:-}}"
UNSIGNED_APK="$ROOT_DIR/android/app/build/outputs/apk/production/release/app-production-release-unsigned.apk"
SIGNED_APK="$ROOT_DIR/android/app/build/outputs/apk/production/release/app-production-release.apk"

if [[ $# -gt 1 ]]; then
	echo "Usage: $0 [adb-device-serial]" >&2
	exit 2
fi

if [[ ! -f "$KEYSTORE" ]]; then
	echo "Release keystore not found: $KEYSTORE" >&2
	echo "Set RELEASE_KEYSTORE or create it once with keytool." >&2
	exit 1
fi

if [[ ! -x "$APKSIGNER" ]]; then
	echo "apksigner not found: $APKSIGNER" >&2
	echo "Set ANDROID_HOME or ANDROID_SDK_ROOT to your Android SDK." >&2
	exit 1
fi

echo "Building web assets..."
cd "$ROOT_DIR"
npm run build-only
npx cap sync android

echo "Building production release APK..."
cd "$ROOT_DIR/android"
./gradlew :app:assembleProductionRelease "-PDEV_BASE_URL=${DEV_BASE_URL:-https://localhost}"
cd "$ROOT_DIR"

echo "Signing APK (enter the keystore password when prompted)..."
"$APKSIGNER" sign \
	--ks "$KEYSTORE" \
	--ks-key-alias "$KEY_ALIAS" \
	--out "$SIGNED_APK" \
	"$UNSIGNED_APK"
"$APKSIGNER" verify --verbose "$SIGNED_APK"

echo "Installing production release..."
if [[ -n "$DEVICE_SERIAL" ]]; then
	adb -s "$DEVICE_SERIAL" install -r "$SIGNED_APK"
else
	adb install -r "$SIGNED_APK"
fi
echo "Installed: $SIGNED_APK"
