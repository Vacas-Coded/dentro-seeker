import { useStore } from '@nanostores/react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { atom } from 'nanostores'
import { createMMKV } from 'react-native-mmkv'
import { useCallback } from 'react'

import { api, ApiError } from '@/api/client'
import type { MeResponse, PendingLink } from '@/api/types'
import { keepOnPhone, type Linked, type LinkedState, mergeLinked } from '@/features/profile/profile-link'
import { useSession } from '@/features/session/use-session'

// Linked email + Luma account of the signed-in wallet (issues #15, #17). Saved on the Dentro account with the 6-digit code
// sent to that address (sides-app#585, rules in profile-link.ts). With an API without that step the values stay on this
// phone, per wallet, and the buy sheet sends the Luma email as `ticket_email`.
export type { Linked, LinkedState }

const store = createMMKV({ id: 'dentro-linked' })
const keyOf = (address: string) => `linked.${address}`

function readLocal(address: string): Linked {
  try {
    const raw = store.getString(keyOf(address))
    const v = raw ? (JSON.parse(raw) as Partial<Linked>) : {}
    return { email: v.email ?? null, luma_email: v.luma_email ?? null }
  } catch {
    return { email: null, luma_email: null }
  }
}

// Values written on this phone in this run, by wallet. The screens subscribe to it so they redraw after a link (feedback
// d85c70da: the Profile kept showing "Not linked" because the React Compiler memoized merge() on (address, query data),
// which don't change when only the phone copy does).
const $written = atom<Record<string, Linked>>({})

function writeLocal(address: string, v: Linked) {
  store.set(keyOf(address), JSON.stringify(v))
  $written.set({ ...$written.get(), [address]: v })
}

// The code being waited for, by wallet. Saved: Android may close the app while you look for the email.
const pendingKey = (address: string) => `pending.${address}`
const $pending = atom<Record<string, PendingLink | null>>({})

function readPending(address: string): PendingLink | null {
  try {
    return JSON.parse(store.getString(pendingKey(address)) || 'null') as PendingLink | null
  } catch {
    return null
  }
}

function writePending(address: string, p: PendingLink | null) {
  store.set(pendingKey(address), JSON.stringify(p))
  $pending.set({ ...$pending.get(), [address]: p })
}

export const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/

function merge(address: string, me: MeResponse | undefined, written: Record<string, Linked>): LinkedState {
  return mergeLinked(me, written[address] ?? readLocal(address))
}

/** Profile + linked accounts of the current session (null when signed out). */
export function useProfile() {
  const { session, address } = useSession()
  const qc = useQueryClient()
  const signedIn = !!session && !!address
  const query = useQuery({
    enabled: signedIn,
    queryKey: ['dentro', 'me', address],
    queryFn: api.me,
    staleTime: 60_000,
  })
  const written = useStore($written)
  const linked = signedIn && address ? merge(address, query.data, written) : null
  const waiting = useStore($pending)
  const saved = signedIn && address ? (waiting[address] === undefined ? readPending(address) : waiting[address]) : null

  /** The server's answer after linking or unlinking: from here on the phone's own copy is not needed. */
  const linkedNow = useCallback(
    (wallet: string, res: MeResponse) => {
      qc.setQueryData<MeResponse>(['dentro', 'me', wallet], (old) => ({ ...old, ...res }))
      writeLocal(wallet, { email: null, luma_email: null })
      writePending(wallet, null)
    },
    [qc],
  )

  /** Link an address (a code goes to it: `pending`) or unlink it (null). */
  const link = useCallback(
    async (patch: Partial<Linked>): Promise<void> => {
      if (!address) throw new ApiError(401, 'not_signed_in')
      const key = ['dentro', 'me', address]
      try {
        const res = await api.link(patch)
        if (res.pending) return writePending(address, res.pending)
        if (res.linked) return linkedNow(address, res)
      } catch (e) {
        const known = !!qc.getQueryData<MeResponse>(key)?.linked
        if (!keepOnPhone(e instanceof ApiError ? e : null, known)) throw e
      }
      writeLocal(address, { ...readLocal(address), ...patch })
      void qc.invalidateQueries({ queryKey: key })
    },
    [address, linkedNow, qc],
  )

  /** The 6-digit code from the email: only now is the address linked. */
  const confirmLink = useCallback(
    async (code: string): Promise<void> => {
      if (!address) throw new ApiError(401, 'not_signed_in')
      linkedNow(address, await api.linkConfirm(code))
    },
    [address, linkedNow],
  )

  const cancelLink = useCallback(() => {
    if (address) writePending(address, null)
  }, [address])

  /** Change the public name (once: sides-app api/_names.js); the Profile card redraws with the server's answer. */
  const rename = useCallback(
    async (name: string) => {
      const key = ['dentro', 'me', address]
      let res: MeResponse
      try {
        res = await api.rename(name)
      } catch (e) {
        if (address && e instanceof ApiError && e.code === 'name_locked') {
          qc.setQueryData<MeResponse>(key, (old) => (old ? { ...old, name_changes_left: 0 } : old))
        }
        throw e
      }
      if (address && res.profile) {
        qc.setQueryData<MeResponse>(key, (old) =>
          old
            ? { ...old, profile: res.profile, name_changes_left: res.name_changes_left ?? old.name_changes_left }
            : { ...res, linked: undefined },
        )
      }
      return res.profile?.display_name ?? name
    },
    [address, qc],
  )

  return {
    ...query,
    profile: query.data?.profile ?? null,
    nameChangesLeft: query.data?.name_changes_left,
    linked,
    link,
    confirmLink,
    cancelLink,
    // Shown until the code is right or it is cancelled: whether it expired is the server's call, not the phone's clock.
    pendingLink: saved,
    rename,
    signedIn,
  }
}
