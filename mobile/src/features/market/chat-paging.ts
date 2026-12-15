// Chat paging (Redox, 15-dic): what the app keeps of a room. Pure functions, no React: `npm test` runs
// scripts/test-chat-filter.mjs on them. Server: GET /api/chat?room&limit=50 (latest) and &before=<id> (older page),
// `more` = older messages exist (sides-app#690). Older servers ignore before/limit and leave `more` out.
import type { ChatMessage } from '@/api/client'

/** Messages fetched per request, and at most how many the app keeps (the oldest go first). */
export const CHAT_PAGE = 50
export const CHAT_KEEP = 300

/** What the app holds of a room, ascending by id; `more` = older messages exist on the server. */
export type ChatWindow = { items: ChatMessage[]; more: boolean }
export type ChatPage = { messages: ChatMessage[]; more?: boolean }

export const EMPTY_CHAT: ChatWindow = { items: [], more: false }

const asc = (list: ChatMessage[]) => [...list].sort((a, b) => a.id - b.id)

function cap(items: ChatMessage[], more: boolean, keep: number): ChatWindow {
  return items.length > keep ? { items: items.slice(-keep), more: true } : { items, more }
}

/** Merge the latest page (polled every few seconds). It replaces what we hold from its oldest id on (edits, deletions);
 * no overlap (many new messages, or the first page) starts over from it. */
export function withNewest(w: ChatWindow, page: ChatPage, keep = CHAT_KEEP): ChatWindow {
  const fresh = asc(page.messages)
  if (!fresh.length) return w.items.length ? w : { items: [], more: page.more === true }
  const from = fresh[0].id
  const last = w.items[w.items.length - 1]
  if (!last || from > last.id) return cap(fresh, page.more === true, keep)
  return cap([...w.items.filter((m) => m.id < from), ...fresh], w.more, keep)
}

/** Add a page of older messages (`before` = our oldest id). Older servers answer the latest page instead: dedupe, and
 * no more pages. At the cap the oldest are dropped, so memory never grows. */
export function withOlder(w: ChatWindow, page: ChatPage, keep = CHAT_KEEP): ChatWindow {
  const oldest = w.items[0]?.id ?? Infinity
  const older = asc(page.messages).filter((m) => m.id < oldest)
  const more = typeof page.more === 'boolean' ? page.more : false
  return cap([...older, ...w.items], more, keep)
}

/** Older pages can be fetched: the server has more and we are under the cap. */
export function canLoadOlder(w: ChatWindow, keep = CHAT_KEEP) {
  return w.more && w.items.length > 0 && w.items.length < keep
}
