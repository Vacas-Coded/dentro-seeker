#!/usr/bin/env bash
# Screen recording of the signed-in app on the CI emulator for the bounty demo video (workflow video-demo).
# Same TEST build as e2e-app (DENTRO_E2E=1: wallet = local devnet TEST keypair) — never the release APK.
# Usage: video-demo.sh <e2e.apk> <out-dir>. One screenrecord clip per scene (rNN-*.mp4) + a screenshot per step.
set -uo pipefail
APK="$1"
OUT="$2"
PKG=fun.dentro.seeker
API=https://sides-preview.vercel.app/api
mkdir -p "$OUT"
: > "$OUT/result.txt"
T0=$(date +%s)
log() { echo "[$(($(date +%s) - T0))s] $*" | tee -a "$OUT/result.txt"; }

dump() {
  adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1
  adb pull /sdcard/ui.xml /tmp/ui.xml > /dev/null 2>&1
}
find_xy() {
  dump
  python3 -I - "$1" /tmp/ui.xml << 'PY'
import re, sys, xml.etree.ElementTree as ET
want, f = sys.argv[1], sys.argv[2]
edits = 0
try:
    nodes = list(ET.parse(f).iter('node'))
except Exception:
    nodes = []
for n in nodes:
    txt, desc = n.get('text') or '', n.get('content-desc') or ''
    if want.startswith('edit:'):
        hit = n.get('class') == 'android.widget.EditText' and edits == int(want[5:])
        if n.get('class') == 'android.widget.EditText': edits += 1
    elif want.startswith('^'):
        hit = txt.startswith(want[1:]) or desc.startswith(want[1:])
    elif want.startswith('~'):
        hit = want[1:] in txt or want[1:] in desc
    else:
        hit = txt == want or desc == want
    if hit:
        a, b, c, d = map(int, re.findall(r'\d+', n.get('bounds')))
        print((a + c) // 2, (b + d) // 2)
        break
PY
}
dismiss_anr() {
  dump
  if grep -q "isn't responding" /tmp/ui.xml 2> /dev/null; then
    local xy
    xy=$(find_xy Wait)
    [ -n "$xy" ] && adb shell input tap $xy
    sleep 2
  fi
}
# tap <target> [max swipes]
tap() {
  local i xy
  for i in $(seq 0 "${2:-5}"); do
    xy=$(find_xy "$1")
    if [ -n "$xy" ]; then
      adb shell input tap $xy
      log "tap '$1' at $xy"
      return 0
    fi
    [ "${2:-5}" -gt 0 ] && adb shell input swipe 540 1500 540 900 600
    sleep 1
  done
  log "MISS '$1'"
  return 1
}
type_text() { sleep 2; adb shell input text "$(printf '%s' "$1" | sed 's/ /%s/g')"; sleep 1; }
kb_open() { adb shell dumpsys input_method | grep -q "mInputShown=true"; }
hide_kb() {
  if kb_open; then adb shell input keyevent KEYCODE_BACK; fi
  sleep 1
}
shot() { sleep "${2:-2}"; dismiss_anr; adb exec-out screencap -p > "$OUT/$1.png" && log "shot $1"; }
link() { adb shell am start -W -a android.intent.action.VIEW -d "$1" "$PKG" > /dev/null; }
# Slow, human-looking scroll (for the recording).
scroll() { adb shell input swipe 540 1500 540 "${1:-900}" 900; sleep "${2:-2}"; }
scroll_up() { adb shell input swipe 540 700 540 1500 900; sleep "${1:-2}"; }
wait_for() {
  local t=0 alt
  while [ "$t" -lt "${3:-60}" ]; do
    IFS='|' read -ra alts <<< "${2//||/|}"
    for alt in "${alts[@]}"; do
      [ -n "$(find_xy "$alt")" ] && break
      alt=""
    done
    if [ -n "$alt" ]; then
      log "PASS  $1 · '$alt'"
      return 0
    fi
    sleep 2
    t=$((t + 2))
  done
  log "FAIL  $1 · no '$2' after ${3:-60}s"
  return 1
}
REC=""
REC_PID=""
rec_start() {
  REC="$1"
  adb shell screenrecord --bit-rate 5000000 --time-limit 175 "/sdcard/$REC.mp4" &
  REC_PID=$!
  sleep 1
  log "rec start $REC"
}
rec_stop() {
  sleep "${1:-2}"
  adb shell pkill -INT screenrecord > /dev/null 2>&1 || adb shell killall -INT screenrecord > /dev/null 2>&1 || true
  wait "$REC_PID" 2> /dev/null || true
  sleep 2
  adb pull "/sdcard/$REC.mp4" "$OUT/$REC.mp4" > /dev/null 2>&1 && log "rec saved $REC ($(stat -c %s "$OUT/$REC.mp4") B)"
  adb shell rm -f "/sdcard/$REC.mp4"
}

adb install -r "$APK"
adb shell cmd uimode night yes || true
adb shell pm grant "$PKG" android.permission.POST_NOTIFICATIONS 2> /dev/null || true
adb shell settings put system show_touches 1 || true
# Clean status bar for the video (demo mode: fixed clock, full battery and signal).
adb shell settings put global sysui_demo_allowed 1 || true
adb shell am broadcast -a com.android.systemui.demo -e command enter > /dev/null || true
adb shell am broadcast -a com.android.systemui.demo -e command clock -e hhmm 1938 > /dev/null || true
adb shell am broadcast -a com.android.systemui.demo -e command battery -e level 100 -e plugged false > /dev/null || true
adb shell am broadcast -a com.android.systemui.demo -e command network -e wifi show -e level 4 > /dev/null || true
adb shell am broadcast -a com.android.systemui.demo -e command notifications -e visible false > /dev/null || true
sleep 20

# Pass 2 (after pass 1 on 15-dic): sign in quietly, then likes, event chat, What can pay (example wallet), Sell form.
adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 > /dev/null
sleep 15
dismiss_anr
tap EUR 0
adb shell input swipe 540 1300 540 800 700
sleep 1
tap English 2
tap Continue 0
tap Next 0
tap Next 0
tap "Get started" 0
sleep 3
link "dentro:///profile"
sleep 5
tap "Connect wallet" 0
sleep 3
tap "Sign in with wallet" 2
wait_for "sign in" "Signed in with wallet" 45

# r09 · Market: stats, then 👍 on an event and the «Most wanted» sort.
rec_start r09-likes
link "dentro:///market"
sleep 6
scroll 900 3
shot 40-market-stats 1
tap "^Want to go ·" 4 && sleep 4
shot 41-liked 1
scroll_up 2
tap "Most wanted" 3 && sleep 4
shot 42-most-wanted 1
scroll 900 3
rec_stop 2

# r10 · Event page: stats, listings, then the event chat at the bottom (one message from the TEST wallet).
EVENT=$(curl -s "$API/listings" | python3 -I -c "
import json, sys, collections
ls = json.load(sys.stdin)['listings']
c = collections.Counter(l['event_id'] for l in ls)
print(min(c, key=lambda e: c[e]))")
log "chat event=$EVENT"
rec_start r10-event-chat
link "dentro:///market/$EVENT"
sleep 8
shot 43-event 1
for i in $(seq 1 14); do
  [ -n "$(find_xy "Send")" ] && break
  scroll 700 1
done
shot 44-chat 1
XY=$(find_xy "Send")
if [ -n "$XY" ]; then
  set -- $XY
  adb shell input tap $(($1 - 420)) "$2"
  type_text "Anyone going tonight? Mine is on Dentro"
  hide_kb
  tap Send 0 && sleep 6
  shot 45-chat-sent 1
  scroll 900 2
fi
rec_stop 2

# r11 · What can pay: example wallet (price, 24 h change, liquidity, can pay / why not).
rec_start r11-what-can-pay
link "dentro:///pay?need=25"
sleep 8
tap "Example wallet" 0 || tap "Show the example wallet" 0
wait_for "example wallet" "~total value||Can pay" 40
shot 46-wcp-example 2
scroll 700 3
shot 47-wcp-tokens 1
scroll 700 3
shot 48-wcp-tokens2 1
scroll 700 3
shot 49-wcp-tokens3 1
rec_stop 2

# r12 · Sell: event, side event, sample QR, price in EUR → USDC at the CoinGecko rate (not published).
rec_start r12-sell-price
link "dentro:///sell"
sleep 6
shot 50-sell 1
tap "Sample QR (test app)" 8
wait_for "sample QR" "Sample QR (test app)" 30
sleep 2
tap "Price in EUR" 4 || tap "^Price in" 4
type_text 25
hide_kb
sleep 3
shot 51-sell-price 1
scroll 600 3
shot 52-sell-price2 1
rec_stop 2

adb shell am broadcast -a com.android.systemui.demo -e command exit > /dev/null || true
adb logcat -d -s ReactNativeJS:V > "$OUT/logcat-reactnativejs.txt" 2>&1 || true
ls -la "$OUT" | tee -a "$OUT/result.txt"
exit 0
