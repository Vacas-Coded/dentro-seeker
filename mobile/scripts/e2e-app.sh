#!/usr/bin/env bash
# Signed-in E2E of the app UI on the CI emulator (workflow e2e-app). Needs the TEST build (DENTRO_E2E=1: the wallet is
# the local devnet TEST keypair, src/e2e/wallet-e2e.ts) — never the release APK.
# Usage: e2e-app.sh <e2e.apk> <out-dir>. Drives: onboarding → Connect + Sign in → faucet → buy the cheapest listing
# → My tickets + QR → make + withdraw an offer → sell with the sample QR → link email + Luma → feedback.
# Every step leaves a screenshot; a step "passes" when the text that proves it is on screen. Summary in $OUT/result.txt.
set -uo pipefail
APK="$1"
OUT="$2"
PKG=fun.dentro.seeker
API=https://sides-preview.vercel.app/api
mkdir -p "$OUT"
PASS=0
FAIL=0
: > "$OUT/result.txt"

dump() {
  adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1
  adb pull /sdcard/ui.xml /tmp/ui.xml > /dev/null 2>&1
}
# Centre of the first node matching $1: exact text/content-desc, "^prefix", "~substring", or "edit:N" (Nth text field).
find_xy() {
  dump
  python3 -I - "$1" /tmp/ui.xml << 'PY'
import re, sys, xml.etree.ElementTree as ET
want, f = sys.argv[1], sys.argv[2]
edits = 0
for n in ET.parse(f).iter('node'):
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
# tap <target> [max swipes]: scrolls down until the target is on screen.
tap() {
  local i xy
  for i in $(seq 0 "${2:-6}"); do
    xy=$(find_xy "$1")
    if [ -n "$xy" ]; then
      adb shell input tap $xy
      echo "tap '$1' at $xy"
      return 0
    fi
    adb shell input swipe 540 1500 540 800 300
    sleep 1
  done
  echo "no '$1' on screen"
  return 1
}
# Round 1 lesson: type only once the field has focus, and close the keyboard with BACK only when it is open
# (ESCAPE did not close it, so later taps landed on its keys: «146», «59TEST…»).
type_text() { sleep 2; adb shell input text "$(printf '%s' "$1" | sed 's/ /%s/g')"; sleep 1; }
kb_open() { adb shell dumpsys input_method | grep -q "mInputShown=true"; }
hide_kb() {
  if kb_open; then adb shell input keyevent KEYCODE_BACK; fi
  sleep 1
}
shot() { sleep "${2:-3}"; dismiss_anr; adb exec-out screencap -p > "$OUT/$1.png" && echo "shot $1"; }
link() { adb shell am start -W -a android.intent.action.VIEW -d "$1" "$PKG" > /dev/null; }
# wait_for <step name> <text>[||<other text>] [seconds]: passes when one of the texts (find_xy matching) shows up.
wait_for() {
  local t=0 alt
  while [ "$t" -lt "${3:-60}" ]; do
    IFS='|' read -ra alts <<< "${2//||/|}"
    for alt in "${alts[@]}"; do
      [ -n "$(find_xy "$alt")" ] && break
      alt=""
    done
    if [ -n "$alt" ]; then
      PASS=$((PASS + 1))
      echo "PASS  $1 · '$2'" | tee -a "$OUT/result.txt"
      return 0
    fi
    sleep 3
    t=$((t + 3))
  done
  FAIL=$((FAIL + 1))
  echo "FAIL  $1 · no '$2' after ${3:-60}s" | tee -a "$OUT/result.txt"
  return 1
}

adb install -r "$APK"
adb shell cmd uimode night yes || true
adb shell pm grant "$PKG" android.permission.POST_NOTIFICATIONS 2> /dev/null || true
adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 > /dev/null
sleep 20

# Onboarding (currency + language, then the 3 intro cards).
tap USD
tap English
tap Continue
tap Next
tap Next
tap "Get started"
sleep 2

# 1. Sign in: Profile › Connect wallet (TEST wallet answers at once) › Sign in with wallet (SIWS).
link "dentro:///profile"
sleep 5
tap "Connect wallet"
sleep 3
tap "Sign in with wallet"
wait_for "sign in" "Signed in with wallet" 45
shot 01-signed-in 1

# 2. Faucet (Wallet tab). The daily limit (3) is fine: the step only needs a balance to show.
link "dentro:///"
sleep 3
tap Wallet
sleep 4
# 3 a day per wallet: after the limit the app must say so plainly (that also passes).
tap "Get 100 test USDC" && wait_for "faucet (new balance or daily-limit message)" "^New balance||~times today" 40
shot 02-faucet 1

# Listings: cheapest one not sold by our TEST profile and without the Luma email step; a second one for the offer.
read -r BUY OFFER < <(curl -s "$API/listings" | python3 -I -c "
import json, sys
ls = [l for l in json.load(sys.stdin)['listings'] if l.get('status') == 'active' and l.get('custody_flow') != 'platform'
      and not str((l.get('seller') or {}).get('name') or '').startswith('TEST') and 3 <= l['price_usdc'] <= 40]
ls.sort(key=lambda l: l['price_usdc'])
print(ls[0]['id'] if ls else '-', ls[1]['id'] if len(ls) > 1 else '-')")
echo "buy=$BUY offer=$OFFER"

# 3. Buy into escrow: Listing › Pay (TEST wallet signs) › Paid · QR unlocked.
link "dentro:///market/listing/$BUY"
sleep 8
# After paying, the app opens the ticket (QR unlocked): «Ready to use».
tap "^Pay " && wait_for "buy into escrow" "Ready to use" 90
shot 03-paid 1

# 4. My tickets + the ticket QR.
link "dentro:///tickets"
sleep 6
wait_for "my tickets" "Active" 30
shot 04-tickets 1
XY=$(find_xy Active)
if [ -n "$XY" ]; then
  set -- $XY
  adb shell input tap "$1" $(($2 + 220))
  sleep 6
fi
wait_for "ticket QR" "^Ticket QR code" 30
shot 05-ticket-qr 1

# 5. Offer on another listing, then withdraw it.
link "dentro:///market/listing/$OFFER"
sleep 8
tap "Make an offer" 8 || true
AMOUNT=$(curl -s "$API/listings" | python3 -I -c "
import json, sys, math
l = [x for x in json.load(sys.stdin)['listings'] if x['id'] == '$OFFER'][0]
print(math.ceil(l['price_usdc'] * 0.6))")
tap "edit:0" 2
type_text "$AMOUNT"
hide_kb
tap "^Make offer ·" 4 && wait_for "make an offer" "^Offer sent" 90
shot 06-offer-sent 1
tap "Withdraw offer" 6 && wait_for "withdraw offer" "Offer withdrawn" 60
shot 07-offer-withdrawn 1

# 6. Sell with the sample QR (test app), price 5, TEST note (the workflow removes it afterwards).
link "dentro:///market/sell"
sleep 6
tap "No ticket? Use a sample QR (test app)" 6
wait_for "sample QR" "Sample QR (test app)" 30
tap "edit:0" 4
type_text 5
hide_kb
tap "^Note for buyers" 4 || tap "edit:1" 4
type_text "TEST e2e app run"
hide_kb
# After publishing, the app opens the new listing (seller's price line) or says it went to review.
tap "^Put it on sale" 6 && wait_for "sell" "^Seller's price: 5 USD||~is now listed||Sent for review" 60
shot 08-sold-listed 1

# 7. Profile › link email (Save) — synced or kept on this phone.
link "dentro:///profile"
sleep 5
tap Link 4
type_text "test-e2e@example.com"
hide_kb
tap Save 3
wait_for "link email" "test-e2e@example.com" 20
shot 09-linked 1

# 8. Feedback, signed in.
tap "Send feedback" 0
sleep 2
tap Idea 0
tap "edit:0" 0
type_text "TEST e2e app run from CI please ignore"
hide_kb
tap Send 3
wait_for "feedback" "Feedback sent" 30
shot 10-feedback 1

adb logcat -d -s ReactNativeJS:V > "$OUT/logcat-reactnativejs.txt" 2>&1 || true
echo "$PASS passed, $FAIL failed" | tee -a "$OUT/result.txt"
[ "$FAIL" -eq 0 ]
