import { useStore } from '@nanostores/react'
import type { AppIdentity } from '@wallet-ui/react-native-kit'
import { atom } from 'nanostores'
import { createMMKV } from 'react-native-mmkv'

import { APP_IDENTITY_URI } from '@/api/config'

// Which identity the app shows the wallet through Mobile Wallet Adapter.
//
// Standard: name + uri + icon of the Dentro web app. Seed Vault Wallet (built with Solflare) scans every payment with
// that uri as the origin and blocks payments from shared free-host subdomains such as *.vercel.app with "Scam site
// detected" / "Sitio web fraudulento detectado" (blowfishxyz/blocklist #204, #207, #223: by design per Solana Mobile
// support; the same transaction sent with no identity uri gets the normal approval screen). Fixed for good by a domain
// we own (+ /.well-known/assetlinks.json); until then, compatibility mode sends the name only.
//
// Compatibility: no uri and no icon (the icon is relative to the uri). The Dentro session (dw1 token) does not depend
// on the MWA identity, so switching only makes the wallet ask to connect again.
const prefs = createMMKV({ id: 'dentro-prefs' })
const KEY = 'wallet.compat.v1'

export const $walletCompat = atom<boolean>(prefs.getBoolean(KEY) ?? false)

export function setWalletCompat(on: boolean) {
  prefs.set(KEY, on)
  $walletCompat.set(on)
}

export function useWalletCompat() {
  return useStore($walletCompat)
}

const STANDARD: AppIdentity = { name: 'Dentro', uri: APP_IDENTITY_URI, icon: 'icons/apple-touch-icon.png' }
const COMPAT: AppIdentity = { name: 'Dentro' }

export function identityFor(compat: boolean): AppIdentity {
  return compat ? COMPAT : STANDARD
}
