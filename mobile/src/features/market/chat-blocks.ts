// People you blocked in the chats: pure rules, no imports, so scripts/test-chat-filter.mjs runs them with plain Node.
// The list lives on this phone (chat-blocks-store.ts). The server doesn't know it: a blocked person can still write,
// you just don't see it in this app. Dentro's own ban (sides-app /api/admin block) is a different thing.

export interface BlockedPerson {
  id: string
  name: string
}

interface BlockableMessage {
  id: number
  kind: string
  mine: boolean
  deleted?: boolean
  author: { id: string; name: string } | null
}

/** The oldest blocks drop out after this many, so the saved list stays small. */
export const BLOCK_MAX = 500

/** Reads the saved list. Anything unexpected is skipped instead of breaking the chats. */
export function parseBlocked(raw: string | undefined): BlockedPerson[] {
  if (!raw) return []
  try {
    const list: unknown = JSON.parse(raw)
    if (!Array.isArray(list)) return []
    return list
      .filter((p): p is { id: string; name?: unknown } => !!p && typeof p.id === 'string' && !!p.id)
      .map((p) => ({ id: p.id, name: typeof p.name === 'string' ? p.name : '' }))
      .slice(-BLOCK_MAX)
  } catch {
    return []
  }
}

export function withBlocked(list: readonly BlockedPerson[], person: BlockedPerson): BlockedPerson[] {
  return [...list.filter((p) => p.id !== person.id), { id: person.id, name: person.name }].slice(-BLOCK_MAX)
}

export function withoutBlocked(list: readonly BlockedPerson[], id: string): BlockedPerson[] {
  return list.filter((p) => p.id !== id)
}

export function isBlocked(list: readonly BlockedPerson[], id: string | null | undefined): boolean {
  return !!id && list.some((p) => p.id === id)
}

/** Who can be blocked from a message: another person. Never yourself, and never Dentro's own notices. */
export function blockableAuthor(m: BlockableMessage): BlockedPerson | null {
  return m.mine || m.kind === 'sides' || !m.author ? null : { id: m.author.id, name: m.author.name }
}

/** The messages to show: without deleted ones, the ones you reported and the ones from people you blocked. */
export function visibleMessages<M extends BlockableMessage>(
  messages: readonly M[],
  blocked: readonly BlockedPerson[],
  reported: readonly number[],
): M[] {
  return messages.filter((m) => !m.deleted && !reported.includes(m.id) && !isBlocked(blocked, blockableAuthor(m)?.id))
}
