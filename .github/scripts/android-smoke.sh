#!/usr/bin/env bash
# Installs the APK on the emulator, starts it, and checks that it keeps running, has not
# crashed, cannot be debugged through the WebView and is not backed up. Leaves a
# screenshot and the log in smoke/.
set -uo pipefail
apk=$(ls "$1"/*.apk | head -1)
app=com.mozaikustasi.game
mkdir -p smoke
adb install -r "$apk"
adb logcat -c
adb shell am start -W -n "$app/.MainActivity"
sleep 40
pid=$(adb shell pidof "$app" | tr -d '\r')
adb logcat -d > smoke/logcat.txt
adb exec-out screencap -p > smoke/screen.png

echo "--- app log"
grep -E " $pid " smoke/logcat.txt | grep -iE "Capacitor|Ads|Console|chromium|AndroidRuntime|WebView" | tail -60
echo "--- package flags"
flags=$(adb shell dumpsys package "$app" | grep -m1 ' flags=' | tr -d '\r')
echo "$flags"
echo "--- screenshot (base64)"
cp smoke/screen.png smoke/screen.jpg
echo "SCREENSHOT-BEGIN"
base64 -w 1000 smoke/screen.jpg
echo "SCREENSHOT-END"

status=0
if [ -z "$pid" ]; then echo "::error::the app is not running"; status=1; fi
if grep -q "FATAL EXCEPTION" smoke/logcat.txt; then echo "::error::the app crashed"; status=1; fi
if [[ "$flags" == *ALLOW_BACKUP* ]]; then echo "::error::backups are allowed"; status=1; fi
if [[ "$flags" == *DEBUGGABLE* ]]; then echo "::error::the app is debuggable"; status=1; fi
# On developer builds of Android (userdebug, as emulator images are) WebView opens its
# inspection socket for every app; only a phone's own Android (user) says something.
build_type=$(adb shell getprop ro.build.type | tr -d '\r')
echo "Android build type: $build_type"
if adb shell cat /proc/net/unix | grep -q "webview_devtools_remote_$pid"; then
  if [ "$build_type" = user ]; then
    echo "::error::the WebView can be inspected"
    status=1
  else
    echo "WebView inspection socket present, as on every $build_type build"
  fi
fi
[ "$status" = 0 ] && echo "emulator checks passed (pid $pid)"
exit "$status"
