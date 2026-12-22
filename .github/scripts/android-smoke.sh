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
grep -iE "Capacitor|Ads|Console|chromium|AndroidRuntime" smoke/logcat.txt | tail -80
echo "--- package flags"
flags=$(adb shell dumpsys package "$app" | grep -m1 ' flags=' | tr -d '\r')
echo "$flags"
echo "--- screenshot (base64 jpeg)"
convert smoke/screen.png -resize 360x -quality 70 smoke/screen.jpg 2>/dev/null || cp smoke/screen.png smoke/screen.jpg
echo "SCREENSHOT-BEGIN"
base64 -w 1000 smoke/screen.jpg
echo "SCREENSHOT-END"

status=0
if [ -z "$pid" ]; then echo "::error::the app is not running"; status=1; fi
if grep -q "FATAL EXCEPTION" smoke/logcat.txt; then echo "::error::the app crashed"; status=1; fi
if [[ "$flags" == *ALLOW_BACKUP* ]]; then echo "::error::backups are allowed"; status=1; fi
if [[ "$flags" == *DEBUGGABLE* ]]; then echo "::error::the app is debuggable"; status=1; fi
if adb shell cat /proc/net/unix | grep -q "webview_devtools_remote_$pid"; then
  echo "::error::the WebView can be inspected"
  status=1
fi
[ "$status" = 0 ] && echo "emulator checks passed (pid $pid)"
exit "$status"
