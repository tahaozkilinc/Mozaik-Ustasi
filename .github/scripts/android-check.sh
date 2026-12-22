#!/usr/bin/env bash
# Stops the build when the release APK is debuggable, allows backups or plain HTTP, lacks
# the AdMob app id, asks for exact alarms, or its page lacks the content security policy or still carries
# development tools. A store build must also be signed with the real upload key.
set -euo pipefail
apk="$1"
tools=$(ls -d "$ANDROID_HOME"/build-tools/*/ | sort -V | tail -1)
fail() {
  echo "::error::$1"
  exit 1
}

manifest=$("$tools/aapt2" dump xmltree "$apk" --file AndroidManifest.xml)
if grep -Eq 'debuggable\([^)]*\)=(true|0xffffffff|-1)' <<<"$manifest"; then fail "the release app is debuggable"; fi
grep -Eq 'allowBackup\([^)]*\)=false' <<<"$manifest" || fail "backups are not turned off"
grep -Eq 'usesCleartextTraffic\([^)]*\)=false' <<<"$manifest" || fail "plain HTTP is not turned off"
grep -q 'networkSecurityConfig' <<<"$manifest" || fail "no network security config"
grep -q 'com.google.android.gms.ads.APPLICATION_ID' <<<"$manifest" || fail "no AdMob app id"
if grep -Eq 'android.permission.(SCHEDULE|USE)_EXACT_ALARM' <<<"$manifest"; then
  fail "the app asks for exact alarms, which Google Play restricts to alarm and calendar apps"
fi

page=$(unzip -p "$apk" assets/public/index.html)
grep -q "Content-Security-Policy" <<<"$page" || fail "the page has no content security policy"
if unzip -l "$apk" | grep -q 'assets/public/sw.js'; then fail "the web build's service worker is in the app"; fi
if unzip -p "$apk" 'assets/public/assets/*.js' | grep -q '__mozaikTest'; then fail "test hooks are in the app"; fi

config=$(unzip -p "$apk" assets/capacitor.config.json)
node -e '
const c = JSON.parse(process.argv[1]);
const ok = c.android?.webContentsDebuggingEnabled === false && c.android?.allowMixedContent === false &&
  c.loggingBehavior === "none" && (c.server?.allowNavigation ?? []).length === 0 && !c.server?.url;
process.exit(ok ? 0 : 1);' "$config" || fail "the Capacitor settings allow WebView inspection, logging, mixed content or navigation"

signer=$("$tools/apksigner" verify --print-certs "$apk" | grep -m1 'certificate DN')
echo "signed by: ${signer#*: }"
if [ "${STORE:-false}" = true ] && grep -q 'CN=Android Debug' <<<"$signer"; then
  fail "a store build is signed with the debug key"
fi
"$tools/aapt2" dump badging "$apk" | grep -E "^package:|^sdkVersion|^targetSdkVersion"
echo "APK checks passed"
