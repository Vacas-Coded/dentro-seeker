import * as SecureStore from 'expo-secure-store'
import { atom } from 'nanostores'

import { setAuthToken } from '@/api/client'
import type { WalletSession } from '@/api/wallet-auth'
import { wipeTickets } from '@/features/tickets/tickets-store'

// Dentro wallet session (`dw1.…` bearer token, 30 days). Kept in the Android keystore-backed SecureStore.
const KEY = 'dentro.session.v1'

export type StoredSession = Pick<WalletSession, 'token' | 'expires_at' | 'address'> & {
  display_name: string | null
}

export const $session = atom<StoredSession | null>(null)
export const $sessionLoaded = atom(false)
/** Wallet address of a session that expired (30 days, or rejected by the API). Its saved tickets stay on the phone. */
export const $expired = atom<string | null>(null)

function isLive(s: StoredSession | null): s is StoredSession {
  return !!s && typeof s.token === 'string' && Date.parse(s.expires_at) > Date.now() + 60_000
}

export async function loadSession() {
  try {
    const raw = await SecureStore.getItemAsync(KEY)
    const s = raw ? (JSON.parse(raw) as StoredSession) : null
    if (isLive(s)) {
      setAuthToken(s.token, s.expires_at)
      $session.set(s)
    } else if (raw) {
      const old = s as StoredSession | null
      if (old?.address) $expired.set(old.address)
      await SecureStore.deleteItemAsync(KEY)
    }
  } catch {
    // Corrupt or unreadable entry: start signed out.
  } finally {
    $sessionLoaded.set(true)
  }
}

export async function saveSession(session: WalletSession) {
  const s: StoredSession = {
    token: session.token,
    expires_at: session.expires_at,
    address: session.address,
    display_name: session.profile?.display_name ?? null,
  }
  setAuthToken(s.token, s.expires_at)
  $expired.set(null)
  $session.set(s)
  await SecureStore.setItemAsync(KEY, JSON.stringify(s))
}

/** Sign out on purpose: forget the session and the tickets saved on this phone. */
export async function clearSession() {
  setAuthToken(null)
  $expired.set(null)
  $session.set(null)
  wipeTickets()
  await SecureStore.deleteItemAsync(KEY)
}

/**
 * The API rejected the token (expired or revoked): ask to sign in again, but keep the saved tickets so the QR still
 * opens offline at the door.
 */
export async function expireSession() {
  const s = $session.get()
  setAuthToken(null)
  if (s) $expired.set(s.address)
  $session.set(null)
  await SecureStore.deleteItemAsync(KEY).catch(() => undefined)
}
