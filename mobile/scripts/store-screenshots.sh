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
# Why Android ended our process. 23 Dec, run 51219233780: the first pass showed Android's home screen instead of the
# app, a new process came up a minute later and nothing in the log said why. exit-info keeps the reason of each death
# (killed by the system, low memory, crash, ANR...) until the app is uninstalled, so read it before the retry does that.
save_exit_reason() {
  {
    echo "== $1 · $(adb shell date | tr -d '\r') · pid: $(adb shell pidof "$PKG" | tr -d '\r')"
    adb shell dumpsys activity exit-info "$PKG"
    adb logcat -d -b events 2> /dev/null | grep -E "am_(proc_start|proc_died|kill|crash|anr|low_memory|wtf)|wm_(finish|destroy)_activity|killinfo" | tail -150
  } >> "$OUT/exit-reason.txt" 2>&1
}
# True when the activity on top is ours.
on_top() { adb shell dumpsys activity activities 2> /dev/null | grep -E "topResumedActivity|mResumedActivity" | grep -q "$PKG/"; }

# Blocks the author of the first message in the event's public chat and checks that the name leaves the screen (dApp Store
# policy: people must be able to block). Reading the chat needs no sign-in, so the emulator can do it for real.
# Never fails the job: the result goes to result.txt.
CHAT_BLOCK="not run"
chat_author() {
  adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1
  adb pull /sdcard/ui.xml /tmp/ui.xml > /dev/null 2>&1
  # Prints "x y name" of the first «name · 14:05» line below the safety note of the chat.
  python3 -I - /tmp/ui.xml << 'PY'
import re, sys, xml.etree.ElementTree as ET
try:
    nodes = list(ET.parse(sys.argv[1]).iter('node'))
except Exception:
    sys.exit()
box = lambda n: list(map(int, re.findall(r'\d+', n.get('bounds'))))
note = [box(n) for n in nodes if 'Never share your private info' in n.get('text', '')]
if note:
    for n in nodes:
        m = re.fullmatch(r'(.+) · [^·]*\d{1,2}:\d{2}[^·]*', n.get('text', ''))
        b = box(n)
        if m and b[1] >= note[0][3] and b[3] - b[1] > 20:
            print((b[0] + b[2]) // 2, (b[1] + b[3]) // 2, m.group(1))
            break
PY
}
# A button of a system dialog; Android may show its text in capitals.
tap_button() {
  local xy
  adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1
  adb pull /sdcard/ui.xml /tmp/ui.xml > /dev/null 2>&1
  xy=$(python3 -I - "$1" /tmp/ui.xml << 'PY'
import re, sys, xml.etree.ElementTree as ET
for n in ET.parse(sys.argv[2]).iter('node'):
    if n.get('class') == 'android.widget.Button' and n.get('text', '').lower() == sys.argv[1].lower():
        a, b, c, d = map(int, re.findall(r'\d+', n.get('bounds')))
        print((a + c) // 2, (b + d) // 2)
        break
PY
)
  [ -n "$xy" ] && adb shell input tap $xy && echo "button '$1' at $xy"
}
chat_block() {
  local i who x y name
  for i in 1 2 3 4 5 6 7 8; do
    who=$(chat_author)
    [ -n "$who" ] && break
    adb shell input swipe 540 1400 540 900 300
    sleep 2
  done
  [ -z "$who" ] && { CHAT_BLOCK="no message found"; return; }
  read -r x y name <<< "$who"
  echo "chat message of '$name' at $x $y"
  adb shell input swipe "$x" "$y" "$x" "$y" 900
  shot 05b-chat-hold 2
  tap_button Block || { CHAT_BLOCK="no menu after holding the message"; return; }
  shot 05c-chat-block-confirm 2
  tap_button Block || { CHAT_BLOCK="no confirmation"; return; }
  shot 05d-chat-blocked 5
  adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1
  if adb shell cat /sdcard/ui.xml | grep -qF "text=\"$name · "; then CHAT_BLOCK="FAILED: '$name' is still there"; else CHAT_BLOCK="ok"; fi
}

# The link is quoted again for the device shell: an & in it (?example=1&need=25) cut the command there.
link() { adb shell "am start -W -a android.intent.action.VIEW -d '$1' $PKG" > /dev/null; }

# Cold boots (no snapshot) keep the launcher busy for a while: wait for the boot and let it settle before the app.
adb wait-for-device
until [ "$(adb shell getprop sys.boot_completed 2> /dev/null | tr -d '\r')" = 1 ]; do sleep 2; done
# 23 Dec: both passes of run 51187956252 were lost to "Pixel Launcher isn't responding" (28 and 27 times). Android can
# keep those dialogs off the screen; a crash or ANR of our own app is still caught from the log at the end.
adb shell settings put global hide_error_dialogs 1
adb logcat -b all -c 2> /dev/null || adb logcat -c 2> /dev/null || true
adb logcat -G 8M 2> /dev/null || true
sleep 20
dismiss_anr
adb install -r "$APK"
adb shell cmd uimode night yes || true
adb shell pm grant "$PKG" android.permission.POST_NOTIFICATIONS 2> /dev/null || true
adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 > /dev/null
# If Android sent the app away while it was starting, write down why and open it once more: the run goes on, and the
# warning keeps it visible. It is not hidden: REOPENED ends up in result.txt.
REOPENED=no
sleep 15
if ! on_top; then
  REOPENED=yes
  echo "::warning title=screenshots::the app was not on screen 15 s after starting, see exit-reason.txt"
  adb exec-out screencap -p > "$OUT/00-not-on-screen.png"
  save_exit_reason "not on screen after start"
  adb shell am start -W -n "$PKG/.MainActivity"
  sleep 10
fi
# v0.5: a required currency + language step comes first (issue #16): Continue is disabled until both are picked.
shot 00-prefs-empty 5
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
# Hong Kong Web3 Festival has a short chat on the test API; any event with a message works.
link "dentro:///market/hkweb3fest27"
sleep 8
chat_block
link "dentro:///market/listing/$LISTING"
shot 06-listing 8
# Pay-with preview (feedback Redox 15-dic, 8): no wallet on the emulator, so ?example=1 shows it for the example wallet.
link "dentro:///market/listing/$LISTING?example=1"
sleep 15
adb shell input swipe 540 1600 540 300 400
shot 06b-listing-pay-preview 3
# Profile first, so What can pay opens on top of it (back → Profile) and 11-profile below pops back to it with no arrow.
link "dentro:///profile"
sleep 3
link "dentro:///profile/pay?example=1&need=25"
shot 07-what-can-pay 20
adb shell input swipe 540 1600 540 300 400
sleep 1
adb shell input swipe 540 1600 540 700 400
shot 08-what-can-pay-tokens 3
# The Sell tab (middle of the tab bar), not /market/sell: the store shot should show Sell selected, with no back arrow.
link "dentro:///sell"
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
# Chats took the Wallet's place in the tab bar; the wallet opens from Profile › Wallet (feedback bca2474b).
link "dentro:///chats"
shot 12-chats 6
link "dentro:///profile"
sleep 3
tap_text Wallet
shot 12-wallet 6
# No wallet app on the emulator: Connect wallet must explain it and offer to install one.
tap_text "Connect wallet"
shot 13-no-wallet 4
tap_text OK
sleep 1
# Valid tokens card (feedback Redox 15-dic, 5) for the example wallet, below the Connect button.
link "dentro:///profile/wallet?example=1"
sleep 15
adb shell input swipe 540 1600 540 500 400
shot 13b-wallet-tokens 3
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
save_exit_reason "end of the pass"
ls -la "$OUT"
# hide_error_dialogs also hides ours, so look for them in the log.
OWN=$(adb logcat -d -b crash,system,main 2> /dev/null | grep -E "ANR in $PKG|Process: $PKG," | sort -u)
if [ -n "$OWN" ]; then
  echo "$OWN" | tee "$OUT/app-crash.txt"
  echo "::error title=screenshots::the app crashed or stopped responding"
  exit 1
fi
# The onboarding taps gate every later shot: if any was missed the shots are not the screens they claim to be.
echo "missed taps: ${MISSED:-none} · ANR dialogs: $ANRS · reopened: $REOPENED · chat block: $CHAT_BLOCK" | tee "$OUT/result.txt"
for k in USD English Next "Get started"; do
  if [[ "$MISSED|" == *"|$k|"* ]]; then
    echo "::error title=screenshots::onboarding tap '$k' missed: these shots are not valid"
    exit 1
  fi
done
