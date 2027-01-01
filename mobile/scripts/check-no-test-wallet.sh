#!/usr/bin/env bash
# Is the CI TEST wallet (src/e2e/wallet-e2e.ts) inside this APK? Looks for its marker in the JS bundle.
# Usage: check-no-test-wallet.sh <app.apk> absent|present. The release build must be `absent`; the TEST build of
# e2e-payments must be `present`, which proves that this search does find it.
set -euo pipefail
APK="$1"
WANT="$2"
B="$(mktemp)"
trap 'rm -f "$B"' EXIT
unzip -p "$APK" assets/index.android.bundle > "$B"
[ "$(stat -c %s "$B")" -gt 1000000 ] || { echo "::error::no JS bundle in $APK"; exit 1; }
# A text that every build has: if it is missing, the bundle is not searchable and «absent» would mean nothing.
grep -qaF "tx_not_allowed" "$B" || { echo "::error::the bundle cannot be searched"; exit 1; }
if grep -qaF -e "DENTRO-E2E-WALLET" -e "TEST e2e wallet" "$B"; then GOT=present; else GOT=absent; fi
echo "TEST wallet in $(basename "$APK"): $GOT (expected $WANT)"
[ "$GOT" = "$WANT" ] || { echo "::error::TEST wallet $GOT in $(basename "$APK"), expected $WANT"; exit 1; }
