#!/usr/bin/env bash
# Installs the APK on the emulator, starts it, and checks that it keeps running, has not
# crashed, cannot be debugged through the WebView and is not backed up. Leaves a
# screenshot and the log in smoke/. Every adb call has a time limit, so an emulator that
# goes away fails the check in seconds instead of hanging the job.
set -uo pipefail
apk=$(ls "$1"/*.apk | head -1)
app=com.mozaikustasi.game
mkdir -p smoke
a() { timeout 90 adb "$@"; }
a install -r "$apk"
a logcat -c
a shell am start -W -n "$app/.MainActivity"
first_pid=$(a shell pidof "$app" | tr -d '\r')
echo "started as pid ${first_pid:-none}"
# Watch it for 40 seconds and say when it stops, if it does.
for second in 5 10 15 20 25 30 35 40; do
  sleep 5
  now=$(a shell pidof "$app" | tr -d '\r')
  if [ -z "$now" ]; then echo "not running at ${second}s"; break; fi
done
pid=$(a shell pidof "$app" | tr -d '\r')
a logcat -d > smoke/logcat.txt
a exec-out screencap -p > smoke/screen.png

echo "--- app log"
watch_pid=${pid:-$first_pid}
if [ -n "$watch_pid" ]; then
  grep -E "^\S+ \S+ +$watch_pid " smoke/logcat.txt |
    grep -iE "Capacitor|Ads|Console|chromium|cr_|AndroidRuntime|WebView|libc|DEBUG|Render" | tail -80
fi
echo "--- app lifecycle, crashes and memory"
grep -iE "$app|Render process|renderer|lowmemorykiller|lmkd|Fatal signal|tombstone|backtrace|FATAL" smoke/logcat.txt |
  grep -vE "GoogleMobileAds|GMA Debug" | tail -80
echo "--- why the app last stopped"
a shell dumpsys activity exit-info "$app" | head -40
echo "--- package flags"
flags=$(a shell dumpsys package "$app" | grep -m1 ' flags=' | tr -d '\r')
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
build_type=$(a shell getprop ro.build.type | tr -d '\r')
echo "Android build type: $build_type"
if [ -n "$pid" ] && a shell cat /proc/net/unix | grep -q "webview_devtools_remote_$pid"; then
  if [ "$build_type" = user ]; then
    echo "::error::the WebView can be inspected"
    status=1
  else
    echo "WebView inspection socket present, as on every $build_type build"
  fi
fi
[ "$status" = 0 ] && echo "emulator checks passed (pid $pid)"
exit "$status"
