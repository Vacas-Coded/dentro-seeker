#!/usr/bin/env bash
# Takes the dApp Store / README screenshots from the real release APK on an Android emulator (CI job "screenshots").
# Usage: store-screenshots.sh <app.apk> <out-dir>. Needs adb + a booted emulator; reads the public test API only.
set -uo pipefail
APK="$1"
OUT="$2"
PKG=fun.dentro.seeker
API=https://sides-preview.vercel.app/api
mkdir -p "$OUT"
MISSED=""
ANRS=0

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
  if [ -n "$xy" ]; then adb shell input tap $xy; echo "tap '$1' at $xy"; else echo "no '$1' on screen"; MISSED="$MISSED|$1"; fi
}
# The CI emulator sometimes shows "Pixel Launcher isn't responding" over the app: answer Wait so it doesn't spoil a shot.
# Loop 2: on v0.5.3-rc.1 a system ANR stayed up the whole run (Wait tapped 20 times), the UI dump only saw the dialog,
# every tap missed and all shots were the currency screen, yet the job was green. Now: name the dialog, close system
# dialogs after a few Waits, and fail the job (see the end) when key taps were missed.
dismiss_anr() {
  local i title
  for i in 1 2 3; do
    adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1
    title=$(adb shell cat /sdcard/ui.xml 2> /dev/null | grep -o "[^\"]*isn't responding" | head -1)
    [ -z "$title" ] && return 0
    echo "ANR: $title"
    ANRS=$((ANRS + 1))
    if [ "$i" -lt 3 ]; then
      tap_text Wait
    else
      adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS > /dev/null 2>&1
      adb shell am start -W -n "$PKG/.MainActivity" > /dev/null 2>&1 || true
    fi
    sleep 3
  done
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

# Onboarding-only pass (temporary capture branch for the onboarding PR): the 4 steps in English and Spanish, plus
# the Back button and the Android back gesture.
adb wait-for-device
until [ "$(adb shell getprop sys.boot_completed 2> /dev/null | tr -d '\r')" = 1 ]; do sleep 2; done
sleep 20
dismiss_anr
adb install -r "$APK"
adb shell cmd uimode night yes || true
adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
launch() {
  adb shell pm grant "$PKG" android.permission.POST_NOTIFICATIONS 2> /dev/null || true
  adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 > /dev/null
}
launch
sleep 20
tap_text USD
adb shell input swipe 540 1300 540 700 300
sleep 1
tap_text English
shot en-1-prefs 2
tap_text Continue
shot en-2-dentro 3
tap_text Next
shot en-3-coingecko 3
tap_text Next
shot en-4-escrow 3
tap_text Back
shot en-5-back-button 3
adb shell input keyevent KEYCODE_BACK
shot en-6-android-back 3
adb shell input keyevent KEYCODE_BACK
shot en-7-android-back-again 3
# Spanish: fresh install state, Español picked on the first step.
adb shell pm clear "$PKG"
launch
sleep 20
tap_text EUR
adb shell input swipe 540 1300 540 700 300
sleep 1
tap_text "Español"
shot es-1-prefs 2
tap_text Continuar
shot es-2-dentro 3
tap_text Siguiente
shot es-3-coingecko 3
tap_text Siguiente
shot es-4-escrow 3
tap_text "Atrás"
shot es-5-back-button 3
adb shell input keyevent KEYCODE_BACK
shot es-6-android-back 3
adb logcat -d -s ReactNativeJS:V > "$OUT/logcat-reactnativejs.txt" 2>&1 || true
ls -la "$OUT"
echo "missed taps: ${MISSED:-none} · ANR dialogs: $ANRS" | tee "$OUT/result.txt"
for k in USD English Continue Next EUR "Español" Continuar Siguiente; do
  if [[ "$MISSED|" == *"|$k|"* ]]; then
    echo "::error title=screenshots::onboarding tap '$k' missed"
    exit 1
  fi
done
