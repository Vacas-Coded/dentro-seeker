#!/usr/bin/env bash
# Buy, offer, report and chat on the CI emulator, signed in, on devnet (workflow e2e-payments). Needs the TEST build
# (DENTRO_E2E=1: the wallet is a devnet TEST key that signs by itself, src/e2e/wallet-e2e.ts), never the release APK.
# Usage: e2e-payments.sh <e2e.apk> <out-dir>. Taps with adb + UI Automator, like store-screenshots.sh. The listings are
# the TEST ones of e2e-payments-devnet.mjs (E2E_STATE). A step passes when the text that proves it is on screen; each one
# leaves a screenshot and the texts of that screen. Results in <out-dir>/result.txt.
set -uo pipefail
APK="$1"
OUT="$2"
PKG=fun.dentro.seeker
HERE="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$OUT"
FAIL=0
: > "$OUT/result.txt"

dump() {
  adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1
  adb pull /sdcard/ui.xml /tmp/ui.xml > /dev/null 2>&1
}
# Centre of the first node that matches $1 (text or content-desc): exact, "~substring", "re:regex" or "edit:N" (Nth text
# field). With $2 = 1 only what can be tapped: not under the header or the tab bar.
find_xy() {
  dump
  python3 -I - "$1" "${2:-0}" /tmp/ui.xml << 'PY'
import re, sys, xml.etree.ElementTree as ET
want, inside, f = sys.argv[1], sys.argv[2] == '1', sys.argv[3]
edits = 0
try:
    root = ET.parse(f)
except Exception:
    sys.exit(0)
for n in root.iter('node'):
    both = [n.get('text') or '', n.get('content-desc') or '']
    if want.startswith('edit:'):
        hit = False
        if n.get('class') == 'android.widget.EditText':
            hit = edits == int(want[5:])
            edits += 1
    elif want.startswith('re:'):
        hit = any(re.search(want[3:], x) for x in both)
    elif want.startswith('~'):
        hit = any(want[1:] in x for x in both)
    else:
        hit = want in both
    if hit:
        a, b, c, d = map(int, re.findall(r'\d+', n.get('bounds')))
        y = (b + d) // 2
        if c <= a or d <= b or (inside and not 230 <= y <= 1640):
            continue
        print((a + c) // 2, y)
        break
PY
}
texts() {
  python3 -I - /tmp/ui.xml << 'PY'
import sys, xml.etree.ElementTree as ET
try:
    for n in ET.parse(sys.argv[1]).iter('node'):
        t = n.get('text') or n.get('content-desc')
        if t: print(t.replace('\n', ' '))
except Exception as e:
    print('no dump:', e)
PY
}
swipe() { adb shell input swipe 540 1400 540 "${1:-800}" 300; sleep 1; }
# Answers Android's own dialogs, if one is over the app (uses the last dump). Logged, so a run says when it happened.
clear_system() {
  local t xy
  for t in "Got it" "Wait"; do
    if texts | grep -qx "$t" && texts | grep -qE "isn't responding|Viewing full screen"; then
      xy=$(find_xy "$t")
      [ -n "$xy" ] && adb shell input tap $xy && echo "system dialog closed with '$t'"
      sleep 2
      dump
    fi
  done
}
# tap <target> [swipes]: scrolls down until the target can be tapped.
tap() {
  local i xy
  for i in $(seq 0 "${2:-7}"); do
    xy=$(find_xy "$1" 1)
    if [ -n "$xy" ]; then
      adb shell input tap $xy
      echo "tap '$1' at $xy"
      return 0
    fi
    clear_system
    swipe
  done
  echo "no '$1' on screen"
  return 1
}
type_text() { sleep 2; adb shell input text "$1"; sleep 1; }
shot() {
  sleep "${2:-2}"
  adb exec-out screencap -p > "$OUT/$1.png"
  dump
  texts > "$OUT/$1.txt"
  echo "shot $1"
}
link() { adb shell am start -W -a android.intent.action.VIEW -d "$1" "$PKG" > /dev/null; }
# seen <seconds> <target>…: 0 when one of the targets shows up in time.
seen() {
  local end=$(($(date +%s) + $1)) x
  shift
  while [ "$(date +%s)" -lt "$end" ]; do
    for x in "$@"; do [ -n "$(find_xy "$x")" ] && return 0; done
    clear_system
    sleep 2
  done
  return 1
}
pass() { echo "PASS  $1" | tee -a "$OUT/result.txt"; }
fail() {
  FAIL=$((FAIL + 1))
  echo "FAIL  $1" | tee -a "$OUT/result.txt"
  dump
  texts | sed 's/^/        | /' | tail -40
}
# check <step> <seconds> <target>…
check() {
  local name="$1" secs="$2"
  shift 2
  if seen "$secs" "$@"; then pass "$name"; else fail "$name · none of: $* (${secs}s)"; return 1; fi
}
listing() { node -p "JSON.parse(require('fs').readFileSync(process.env.E2E_STATE)).ids['$1'].id"; }
chat() { node -p "JSON.parse(require('fs').readFileSync(process.env.E2E_STATE)).chat['$1']"; }
# A button of an Android dialog, which may show its text in capitals.
press() { sleep 1; tap "re:(?i)^$1\$" 0; }
open_listing() { link "dentro:///market/listing/$(listing "$1")"; seen 40 "You pay"; }

adb wait-for-device
until [ "$(adb shell getprop sys.boot_completed 2> /dev/null | tr -d '\r')" = 1 ]; do sleep 2; done
# Android's own windows covered the app for the whole second run: «Pixel Launcher isn't responding» (#107) and the
# «Viewing full screen» hint. Off before anything opens; clear_system answers the ones that were already up.
adb shell settings put global hide_error_dialogs 1
adb shell settings put secure immersive_mode_confirmations confirmed
sleep 20
adb shell settings put secure show_ime_with_hard_keyboard 0 # no keyboard over the screen; `input text` still types
for s in window_animation_scale transition_animation_scale animator_duration_scale; do
  adb shell settings put global $s 0
done
adb install -r "$APK"
adb shell cmd uimode night yes || true
adb shell pm grant "$PKG" android.permission.POST_NOTIFICATIONS 2> /dev/null || true
adb logcat -c || true
adb logcat -s ReactNativeJS:V AndroidRuntime:E > "$OUT/logcat.txt" 2>&1 &
LOGCAT=$!
adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 > /dev/null
seen 120 USD || { fail "the app did not reach its first screen"; shot 00-start; exit 1; }
for t in USD English Continue Next Next "Get started"; do tap "$t" 1; sleep 1; done

# 1. Sign in with the TEST wallet (SIWS).
link "dentro:///profile"
seen 30 "Connect wallet"
tap "Connect wallet"
seen 20 "Sign in with wallet"
tap "Sign in with wallet"
check "sign in" 60 "Signed in with wallet" || { shot 01-signed-in; exit 1; }
shot 01-signed-in

# 2. The price goes up while the buyer has the old one on screen: nothing may be charged.
open_listing reprice
seen 30 're:^Pay [0-9.,]+ USDC$'
shot 02a-before-reprice 0
node "$HERE/e2e-payments-devnet.mjs" reprice reprice 9 || fail "the TEST seller could not change the price"
tap 're:^Pay [0-9.,]+ USDC$'
check "price changed under the buyer: not charged" 60 "~Price changed"
shot 02b-price-changed

# 3. Buy, priced in USDC → the ticket opens with its QR.
open_listing buyUsdc
shot 03a-buy-listing 1
tap 're:^Pay [0-9.,]+ USDC$'
check "buy (USDC price)" 120 "Ready to use"
check "ticket QR" 40 "Ticket QR code"
shot 03b-bought

# 4. Report that ticket. First the reason whose text differs from the server's, then a plain one if it was refused.
tap "Report a problem"
tap "Unreadable or fake QR"
shot 04a-report-form
tap "Freeze & report"
if check "report «Unreadable or fake QR»" 90 "Payment frozen"; then :; else
  shot 04b-report-refused
  tap "QR rejected at the door"
  tap "Freeze & report"
  check "report «QR rejected at the door»" 90 "Payment frozen"
fi
shot 04c-reported 3

# 5. Buy, priced in EUR: the app converts at today's rate, like the server.
open_listing buyEur
shot 05a-buy-eur-listing 1
tap 're:^Pay [0-9.,]+ USDC$'
check "buy (EUR price)" 120 "Ready to use"
shot 05b-bought-eur

# 6. Offer 6 USDC on a 10 USDC listing, then withdraw it.
open_listing offer
tap "Your offer in USDC" || tap edit:0
type_text 6
# The keyboard covers the button after typing (run 51412749264), so the amount line just above it also counts
# («6.20 USDC locked (offer + 2.5% + network)…»). tap scrolls to the button before pressing it.
check "offer form" 15 "Make offer · 6.00 USDC" 're:^6\.[0-9]{2} USDC locked'
shot 06a-offer-form 1
tap "Make offer · 6.00 USDC"
check "offer" 120 "Offer sent"
shot 06b-offer-sent
tap "Withdraw offer"
check "withdraw offer" 90 "Offer withdrawn"
shot 06c-offer-withdrawn

# 7. dApp Store policy (#109), signed in: report a listing, write to the seller, block, unblock and report a person.
# The listing's report stops at the question: a new listing each run would leave a new report in Dentro's Admin each time.
open_listing offer
tap "Report this listing"
check "report a listing: asks first" 15 "Report this listing?" && shot 07a-report-listing 0
press Cancel
tap "Message the seller"
check "private chat: the seller's message" 40 "~$(chat hello)"
tap "~Write to " || tap edit:0
type_text "$(chat reply | sed 's/ /%s/g')"
tap Send
# The field empties, and shows its hint again, only once the server has the message. verify looks for it on the seller's side.
check "private chat: message sent" 30 "~Write to "
shot 07b-private-chat
tap Block
press Block
check "block the seller" 15 "~You blocked this person"
shot 07c-blocked 0
if [ -z "$(find_xy "~$(chat hello)")" ]; then pass "blocked: the messages are gone"; else fail "blocked: a message is still there"; fi
tap Unblock
check "unblock: the messages are back" 30 "~$(chat hello)"
# The seller is the same TEST profile every run and the server keeps one report per person and target: one row in all.
tap Report
press "Spam or scam"
check "report a person" 12 "Reported"
shot 07d-person-reported 0

kill "$LOGCAT" 2> /dev/null
echo "$FAIL failed on screen" | tee -a "$OUT/result.txt"
[ "$FAIL" -eq 0 ]
