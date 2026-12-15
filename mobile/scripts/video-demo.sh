#!/usr/bin/env bash
# Screen recording of the signed-in app on the CI emulator for the bounty demo video (workflow video-demo).
# Same TEST build as e2e-app (DENTRO_E2E=1: wallet = local devnet TEST keypair) — never the release APK.
# v0.6.2 (adff5a7): final bounty video. Usage: video-demo.sh <e2e.apk> <out-dir>. One screenrecord clip per scene (rNN-*.mp4) + a screenshot per step.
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

# Pass 2 (v0.6.2): pass 1 recorded r01–r05, r08, r09. Here: sign in quietly, then r06 What can pay (route moved to
# /market/pay in v0.6.2) and r07 offer (on a listing picked right before, still on sale).
adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 > /dev/null
sleep 15
dismiss_anr
tap EUR 0 || adb shell input tap 791 745
sleep 2
tap English 0 || adb shell input tap 322 1168
sleep 2
shot 00b-prefs 0
tap Continue 0 || adb shell input tap 540 1625
for i in 1 2 3; do
  sleep 2
  tap Next 0 || adb shell input tap 670 1625
done
sleep 2
tap "Get started" 0 || adb shell input tap 670 1625
sleep 3
link "dentro:///profile"
sleep 5
tap "Connect wallet" 0
sleep 3
tap "Sign in with wallet" 2
wait_for "sign in" "Signed in with wallet" 45

# r06 · What can pay: example wallet (price, 24 h, liquidity), then simulate paying with SOL (Jupiter quote, nothing signed).
rec_start r06-what-can-pay
link "dentro:///market/pay?example=1&need=25"
sleep 6
wait_for "example wallet" "~total value||~TOTAL VALUE||Can pay||CAN PAY" 60
sleep 2
shot 20-wcp-example 1
scroll 700 3
shot 21-wcp-tokens 1
tap "^Pay with SOL" 6 && sleep 3
shot 22-wcp-sim-open 1
tap Simulate 3
wait_for "simulate" "Simulation · devnet · nothing signed||~nothing signed" 45
sleep 2
shot 23-wcp-simulated 1
scroll 600 3
shot 24-wcp-simulated2 1
rec_stop 2

# r07 · Offer on a listing still on sale (money locked in escrow), then withdraw (refunded).
OFFER=$(curl -s "$API/listings" | python3 -I -c "
import json, sys
ls = [l for l in json.load(sys.stdin)['listings'] if l.get('status') == 'active' and l.get('custody_flow') != 'platform'
      and not str((l.get('seller') or {}).get('name') or '').startswith('TEST') and 5 <= l['price_usdc'] <= 60]
ls.sort(key=lambda l: -l['price_usdc'])
print(ls[0]['id'] if ls else '-')")
log "offer=$OFFER"
rec_start r07-offer
link "dentro:///market/listing/$OFFER"
sleep 8
shot 29a-offer-listing 1
tap "Make an offer" 8 || true
sleep 1
AMOUNT=$(curl -s "$API/listings" | python3 -I -c "
import json, sys, math
l = [x for x in json.load(sys.stdin)['listings'] if x['id'] == '$OFFER'][0]
print(math.ceil(l['price_usdc'] * 0.7))")
tap "edit:0" 2
type_text "$AMOUNT"
hide_kb
shot 29-offer-form 1
tap "^Make offer ·" 4 && wait_for "make an offer" "Offer sent||Sent · confirming||^Your offer:" 90
shot 30-offer-sent 2
tap "Withdraw offer" 6 && wait_for "withdraw offer" "Offer withdrawn||Refunded" 60
shot 31-offer-withdrawn 2
rec_stop 2

adb shell am broadcast -a com.android.systemui.demo -e command exit > /dev/null || true
adb logcat -d -s ReactNativeJS:V > "$OUT/logcat-reactnativejs.txt" 2>&1 || true
ls -la "$OUT" | tee -a "$OUT/result.txt"
exit 0
