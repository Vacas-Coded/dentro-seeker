#!/usr/bin/env bash
# Takes the dApp Store / README screenshots from the real release APK on an Android emulator (CI job "screenshots").
# Usage: store-screenshots.sh <app.apk> <out-dir>. Needs adb + a booted emulator; reads the public test API only.
set -uo pipefail
APK="$1"
OUT="$2"
PKG=fun.dentro.seeker
API=https://sides-preview.vercel.app/api
mkdir -p "$OUT"

shot() { sleep "${2:-4}"; dismiss_anr; adb exec-out screencap -p > "$OUT/$1.png" && echo "shot $1"; }
# Taps the first view whose text (or content-desc) equals $1, using a UI Automator dump.
tap_text() {
  adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1
  adb pull /sdcard/ui.xml /tmp/ui.xml > /dev/null 2>&1
  local xy
  xy=$(python3 -I - "$1" /tmp/ui.xml << 'PY'
import re, sys, xml.etree.ElementTree as ET
want, f = sys.argv[1], sys.argv[2]
for n in ET.parse(f).iter('node'):
    if n.get('text') == want or n.get('content-desc') == want:
        a, b, c, d = map(int, re.findall(r'\d+', n.get('bounds')))
        print((a + c) // 2, (b + d) // 2)
        break
PY
)
  if [ -n "$xy" ]; then adb shell input tap $xy; echo "tap '$1' at $xy"; else echo "no '$1' on screen"; fi
}
# The CI emulator sometimes shows "Pixel Launcher isn't responding" over the app: answer Wait so it doesn't spoil a shot.
dismiss_anr() {
  adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1
  if adb shell cat /sdcard/ui.xml 2> /dev/null | grep -q "isn't responding"; then
    tap_text Wait
    sleep 2
  fi
}
# Like tap_text, but scrolls down (up to 5 swipes) until the text is on screen (loop 1: the Spanish intro row was
# below the fold after one swipe, so shots 19/20 were Settings again).
tap_text_scroll() {
  local i
  for i in 1 2 3 4 5 6; do
    adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1
    if adb shell cat /sdcard/ui.xml 2> /dev/null | grep -qF "text=\"$1\""; then
      tap_text "$1"
      return 0
    fi
    adb shell input swipe 540 1500 540 700 300
    sleep 1
  done
  echo "no '$1' after scrolling"
  return 1
}
link() { adb shell am start -W -a android.intent.action.VIEW -d "$1" "$PKG" > /dev/null; }

adb install -r "$APK"
adb shell cmd uimode night yes || true
adb shell pm grant "$PKG" android.permission.POST_NOTIFICATIONS 2> /dev/null || true
adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 > /dev/null
# v0.5: a required currency + language step comes first (issue #16): Continue is disabled until both are picked.
shot 00-prefs-empty 20
tap_text Continue
tap_text USD
adb shell input swipe 540 1300 540 700 300
sleep 1
tap_text English
shot 00-prefs-picked 2
tap_text Continue
shot 01-intro-dentro 3
tap_text Next
shot 02-intro-coingecko 3
tap_text Next
shot 03-intro-escrow 3
tap_text "Get started"
sleep 2
link "dentro:///market"
shot 04-market 8

EVENT=$(curl -s "$API/listings" | python3 -I -c "import json,sys,collections; d=json.load(sys.stdin)['listings']; print(collections.Counter(l['event_id'] for l in d).most_common(1)[0][0])")
LISTING=$(curl -s "$API/listings?event=$EVENT" | python3 -I -c "import json,sys; print(json.load(sys.stdin)['listings'][0]['id'])")
echo "event=$EVENT listing=$LISTING"
link "dentro:///market/$EVENT"
shot 05-event 8
link "dentro:///market/listing/$LISTING"
shot 06-listing 8
link "dentro:///pay?example=1&need=25"
shot 07-what-can-pay 20
adb shell input swipe 540 1600 540 300 400
sleep 1
adb shell input swipe 540 1600 540 700 400
shot 08-what-can-pay-tokens 3
link "dentro:///market/sell"
shot 09-sell 8
link "dentro:///tickets"
shot 10-tickets 6
link "dentro:///profile"
shot 11-profile 6
link "dentro:///profile/settings"
shot 11-settings 6
# Feedback button (top right of every screen, issue #19): screenshot + text sheet. Not sent from CI.
link "dentro:///market/listing/$LISTING"
sleep 6
tap_text "Send feedback"
shot 14-feedback 4
adb shell input keyevent KEYCODE_BACK
sleep 1
link "dentro:///"
sleep 3
tap_text Wallet
shot 12-wallet 6
# No wallet app on the emulator: Connect wallet must explain it and offer to install one.
tap_text "Connect wallet"
shot 13-no-wallet 4
tap_text OK
sleep 1
# Spanish (issue #16): switch the language in Profile › Settings, then a few screens.
link "dentro:///profile/settings"
sleep 5
tap_text "Español"
shot 15-es-settings 3
link "dentro:///market"
shot 16-es-market 6
link "dentro:///market/listing/$LISTING"
shot 17-es-listing 6
link "dentro:///profile"
shot 18-es-profile 4
link "dentro:///profile/settings"
sleep 4
tap_text_scroll "Ver la introducción otra vez"
sleep 3
tap_text "Continuar"
tap_text "Siguiente"
shot 19-es-intro-coingecko 3
tap_text "Siguiente"
shot 20-es-intro-escrow 3
adb logcat -d -s ReactNativeJS:V > "$OUT/logcat-reactnativejs.txt" 2>&1 || true
ls -la "$OUT"
