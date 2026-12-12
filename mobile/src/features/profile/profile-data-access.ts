import { useQuery, useQueryClient } from '@tanstack/react-query'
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

function writeLocal(address: string, v: Linked) {
  store.set(keyOf(address), JSON.stringify(v))
}

export const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/

function merge(address: string, me: MeResponse | undefined): LinkedState {
  const local = readLocal(address)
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
  const linked = signedIn && address ? merge(address, query.data) : null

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

  return { ...query, profile: query.data?.profile ?? null, linked, link, signedIn }
}
