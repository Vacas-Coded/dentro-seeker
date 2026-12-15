import { useStore } from '@nanostores/react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { atom } from 'nanostores'
import { createMMKV } from 'react-native-mmkv'
import { useCallback } from 'react'

import { api, ApiError } from '@/api/client'
import type { MeResponse } from '@/api/types'
import { useSession } from '@/features/session/use-session'

// Linked email + Luma account of the signed-in wallet (issues #15, #17). Saved on the Dentro account through
// POST /api/me {action:"link"} (sides-app#585). Until the API has it (or its database column), the values stay on this
// phone, per wallet, and the buy sheet still sends the Luma email as `ticket_email` (the API already takes that).
export type Linked = { email: string | null; luma_email: string | null }
export type LinkedState = Linked & { synced: boolean }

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

export const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/

function merge(address: string, me: MeResponse | undefined, written: Record<string, Linked>): LinkedState {
  const local = written[address] ?? readLocal(address)
  const server = me?.linked
  if (!server) return { ...local, email: me?.profile?.email ?? local.email, synced: false }
  return {
    email: server.email ?? local.email,
    luma_email: server.luma_email ?? local.luma_email,
    synced: true,
  }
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

  /** Link or unlink (null) the email and/or the Luma account. Returns whether the Dentro account has it too. */
  const link = useCallback(
    async (patch: Partial<Linked>): Promise<{ synced: boolean }> => {
      if (!address) throw new ApiError(401, 'not_signed_in')
      const next = { ...readLocal(address), ...patch }
      let synced = false
      try {
        const res = await api.link(patch)
        synced = !!res.linked
        if (res.linked) qc.setQueryData(['dentro', 'me', address], res)
      } catch (e) {
        // Keep it on the phone when the API can't store it yet; a bad email is a real error.
        if (e instanceof ApiError && (e.code === 'bad_email' || e.status === 401 || e.status === 429)) throw e
      }
      writeLocal(address, next)
      if (!synced) void qc.invalidateQueries({ queryKey: ['dentro', 'me', address] })
      return { synced }
    },
    [address, qc],
  )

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
    rename,
    signedIn,
  }
}
