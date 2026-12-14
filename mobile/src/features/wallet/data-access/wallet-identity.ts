import { useStore } from '@nanostores/react'
import type { AppIdentity } from '@wallet-ui/react-native-kit'
import { atom } from 'nanostores'
import { createMMKV } from 'react-native-mmkv'

// Which identity the app shows the wallet through Mobile Wallet Adapter.
//
// Standard: name + uri + icon of the Dentro web app. Seed Vault Wallet (built with Solflare) scans every payment with
// that uri as the origin and blocks payments from shared free-host subdomains such as *.vercel.app with "Scam site
// detected" / "Sitio web fraudulento detectado" (blowfishxyz/blocklist #204, #207, #223: by design per Solana Mobile
// support; the same transaction sent with no identity uri gets the normal approval screen). Fixed for good by a domain
// we own (+ /.well-known/assetlinks.json): dentro.cloud since 14-Dec, used when it answers (api/host.ts), else the
// sides-preview fallback. Compatibility mode sends the name only.
//
// Compatibility: no uri and no icon (the icon is relative to the uri). The Dentro session (dw1 token) does not depend
// on the MWA identity, so switching only makes the wallet ask to connect again.
const prefs = createMMKV({ id: 'dentro-prefs' })
const KEY = 'wallet.compat.v1'

// 15-Dec (feedback 475437b8): the toggle left Settings, dentro.cloud makes the standard identity work. A flag saved by an
// older build is cleared so nobody stays stuck in compatibility mode with no way to turn it off.
prefs.remove(KEY)

export const $walletCompat = atom<boolean>(false)

export function useWalletCompat() {
  return useStore($walletCompat)
}

const COMPAT: AppIdentity = { name: 'Dentro' }

/** `web`: origin of the host in use (api/host.ts); its host is also the SIWS domain. */
export function identityFor(compat: boolean, web: string): AppIdentity {
  return compat ? COMPAT : { name: 'Dentro', uri: web, icon: 'icons/apple-touch-icon.png' }
}
