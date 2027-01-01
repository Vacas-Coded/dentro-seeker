import { useStore } from '@nanostores/react'
import { atom } from 'nanostores'
import { createMMKV } from 'react-native-mmkv'

import { API_NETWORK, IS_MAINNET, PRIMARY_API_BASE, PRIMARY_WEB_BASE } from '@/api/config'
import { FALLBACK_WEB, makeHost, pickHost, type AppHost } from '@/api/host-pick'

// The host in use (own domain or the sides-preview fallback), chosen once per app start: see host-pick.ts.
// Until the check ends, the last choice (saved on the phone) is shown, so the wallet identity rarely changes.
const PRIMARY = makeHost(PRIMARY_WEB_BASE, PRIMARY_API_BASE)
// The fallback is the test app: a mainnet build must never talk to it, so there it has no second host.
const FALLBACK = IS_MAINNET ? PRIMARY : makeHost(FALLBACK_WEB)

const prefs = createMMKV({ id: 'dentro-host' })
const KEY = 'host.web.v1'

const saved = prefs.getString(KEY)
export const $appHost = atom<AppHost>(saved === PRIMARY.web ? PRIMARY : FALLBACK)

let ready: Promise<AppHost> | null = null

/** Resolves the host once (at most ~4 s). Every API call waits for it. */
export function hostReady(): Promise<AppHost> {
  if (!ready) {
    ready = pickHost(PRIMARY, FALLBACK, API_NETWORK, (url, init) => fetch(url, init)).then((h) => {
      prefs.set(KEY, h.web)
      $appHost.set(h)
      return h
    })
  }
  return ready
}

export function currentHost(): AppHost {
  return $appHost.get()
}

export function useAppHost(): AppHost {
  return useStore($appHost)
}
