import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api, type EventVote, type EventVotes } from '@/api/client'

/** All live listings (≤300, newest first). Filtering per event happens on the device to save calls. */
export function useListings() {
  return useQuery({ queryKey: ['dentro', 'listings'], queryFn: () => api.listings(), staleTime: 10_000 })
}

export function useListing(id: string | undefined) {
  const q = useListings()
  return { ...q, listing: q.data?.listings.find((l) => l.id === id) ?? null }
}

const VOTES_KEY = ['dentro', 'event-votes']

/** Likes / dislikes per event (+ mine when signed in). Older servers without votes: the query fails and the UI hides. */
export function useEventVotes(signedIn: boolean) {
  return useQuery({ queryKey: [...VOTES_KEY, signedIn], queryFn: api.eventVotes, staleTime: 15_000, retry: 1 })
}

/** Score for «Most wanted»: likes minus dislikes, then likes. */
export function voteScore(v: EventVotes | undefined, id: string) {
  const c = v?.counts[id]
  return c ? (c.up - c.down) * 10_000 + c.up : 0
}

/** One vote per event: tapping your current vote again clears it. Optimistic, rolled back on error. */
export function useVoteEvent(signedIn: boolean) {
  const qc = useQueryClient()
  const key = [...VOTES_KEY, signedIn]
  return useMutation({
    mutationFn: ({ id, vote }: { id: string; vote: EventVote | null }) => api.voteEvent(id, vote),
    onMutate: async ({ id, vote }) => {
      await qc.cancelQueries({ queryKey: key })
      const prev = qc.getQueryData<EventVotes>(key)
      if (prev) {
        const was = prev.mine[id]
        const c = { ...(prev.counts[id] ?? { up: 0, down: 0 }) }
        if (was) c[was] = Math.max(0, c[was] - 1)
        if (vote) c[vote] += 1
        const mine = { ...prev.mine }
        if (vote) mine[id] = vote
        else delete mine[id]
        qc.setQueryData<EventVotes>(key, { ...prev, counts: { ...prev.counts, [id]: c }, mine })
      }
      return { prev }
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(key, ctx.prev)
    },
    onSettled: () => void qc.invalidateQueries({ queryKey: VOTES_KEY }),
  })
}

/** Market stats (#34). Older servers without /api/stats: the query fails and the stats block hides. */
export function useMarketStats() {
  return useQuery({ queryKey: ['dentro', 'stats'], queryFn: api.stats, staleTime: 60_000, retry: 1 })
}

/** Chat room of an event (`ev:<event>`) or of one of its side events (`side:<event>:<side>`), sides-app /api/chat. */
export function chatRoom(eventId: string, sideId?: string | null) {
  return sideId ? `side:${eventId}:${sideId}` : `ev:${eventId}`
}

/** Last 60 messages of a public room, refreshed every 6 s while the screen is open (`enabled`). */
export function useEventChat(room: string, enabled: boolean) {
  return useQuery({
    queryKey: ['dentro', 'chat', room],
    queryFn: () => api.chat(room),
    refetchInterval: enabled ? 6_000 : false,
    enabled,
    retry: 1,
  })
}

export function useSendChat(room: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: string) => api.sendChat(room, body),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['dentro', 'chat', room] }),
  })
}

/** Your 1:1 chats (#31), newest first; order rooms are left out. Refreshed every 15 s while the list is open. */
export function useDmRooms(enabled: boolean) {
  return useQuery({
    queryKey: ['dentro', 'chat', 'rooms'],
    queryFn: async () => (await api.chatRooms()).rooms.filter((r) => r.peer && r.room.startsWith('dm:')),
    refetchInterval: enabled ? 15_000 : false,
    enabled,
    retry: 1,
  })
}

/** Room name of the 1:1 chat with `peer` (a Dentro profile id). */
export function useDmRoom(peer: string, enabled: boolean) {
  return useQuery({
    queryKey: ['dentro', 'chat', 'dm', peer],
    queryFn: () => api.dmRoom(peer),
    enabled,
    retry: false,
    staleTime: Infinity,
  })
}

export function useReportMessage() {
  return useMutation({ mutationFn: ({ id, reason }: { id: number; reason: string }) => api.reportMessage(id, reason) })
}
