#!/usr/bin/env bash
# Installs the simulator build on an iPhone simulator, starts it and checks that it keeps
# running. Leaves a screenshot and the app's log in smoke/.
set -uo pipefail
app_path="$1"
bundle=com.mozaikustasi.game
mkdir -p smoke
udid=$(xcrun simctl list devices available -j | python3 -c '
import json, sys
devices = json.load(sys.stdin)["devices"]
phones = [d for runtime, ds in devices.items() if "iOS" in runtime for d in ds if d["name"].startswith("iPhone")]
print(phones[-1]["udid"])')
xcrun simctl boot "$udid"
xcrun simctl bootstatus "$udid" -b > /dev/null
xcrun simctl install "$udid" "$app_path"
xcrun simctl launch "$udid" "$bundle"
sleep 40
xcrun simctl io "$udid" screenshot smoke/screen.png
running=$(xcrun simctl spawn "$udid" launchctl list | grep -c "$bundle" || true)
xcrun simctl spawn "$udid" log show --last 2m --style compact --predicate 'process == "App"' > smoke/app.log 2>/dev/null || true

echo "--- app log"
grep -iE "error|fault|GAD|Google|Capacitor|UMP|tracking" smoke/app.log | tail -60
echo "--- screenshot (base64 jpeg)"
sips -Z 800 -s format jpeg -s formatOptions 60 smoke/screen.png --out smoke/screen.jpg > /dev/null
echo "SCREENSHOT-BEGIN"
base64 -b 1000 -i smoke/screen.jpg
echo "SCREENSHOT-END"

if [ "$running" = 0 ]; then
  echo "::error::the app is not running"
  exit 1
fi
echo "simulator checks passed"
