// Client-side chat safety filter (feedback Papito, 15-dic): no links, no wallet-drainer bait, no repeats, no floods.
// Pure functions, no React: `npm test` runs scripts/test-chat-filter.mjs on it. The server enforces the same rules
// (sides-app#690 api/_chatguard.js: 500 chars, 8/min, repeats within 10 min); this only saves honest users a round trip
// and keeps links out of sight.

/** Why a message can't be sent. The English text is also the i18n key. */
export type ChatBlock = 'No links' | 'Too long' | 'Looks like a scam' | 'Already sent' | 'Too fast · wait'

/** What you sent lately on this phone (newest last). */
export type ChatSent = { body: string; at: number }

/** Same limits as the server: max length, max messages per window, and how long a repeat counts as a repeat. */
export const MAX_LEN = 500
export const RATE_MAX = 8
export const RATE_WINDOW_MS = 60_000
export const REPEAT_MS = 600_000

const TLD =
  'com|net|org|io|xyz|me|ly|gg|co|app|link|site|online|finance|fi|to|cc|ru|top|live|dev|ai|club|info|biz|vip|pro|sh|tv|es|us|uk|eth|sol|website|click|claims?'
// Dots, including spelled out: «dot», «(dot)», «[.]», «punto».
const DOT = String.raw`(?:\.|\s*[([]\s*(?:\.|dot|punto)\s*[)\]]\s*|\s+(?:dot|punto)\s+)`
const LINK = new RegExp(
  [
    String.raw`\b(?:https?|ftp)\s*:\s*\/\/\S*`,
    String.raw`\bwww\s*${DOT}\s*\S+`,
    String.raw`\b(?:[a-z0-9-]+${DOT})+(?:${TLD})\b(?:\/\S*)?`,
  ].join('|'),
  'gi',
)

const BAIT = [
  /\bseeds?\b/,
  /\bseed\s*phrase/,
  /\b(?:private|secret)\s*key/,
  /\brecovery\s*phrase/,
  /\bmnemonic/,
  /\b12\s*(?:or\s*24\s*)?words\b/,
  /\bclaim\b.{0,20}\bairdrop|\bairdrop\b.{0,20}\bclaim/,
  /\b(?:dm|pm|inbox|message)\s*me\b/,
  /\bvalidate\s*(?:your\s*)?wallet/,
  /\bconnect\s*your\s*wallet/,
  /\bfrase\s*semilla|\bsemillas?\b|\bclave\s*privada|\bpalabras\s*secretas/,
  /\b(?:escribeme|hablame|md)\s*(?:al|por)?\s*privado|\bmandame\s*(?:un\s*)?(?:md|privado)/,
  /\breclama\b.{0,20}\bairdrop/,
]

/** Lowercase, no accents, spaces collapsed: «Escríbeme  por Privado» → «escribeme por privado». */
export function normalize(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
}

export function hasLink(body: string) {
  LINK.lastIndex = 0
  return LINK.test(normalize(body))
}

/** Received messages: links are shown as «[link]». */
export function maskLinks(body: string) {
  return body.replace(LINK, '[link]')
}

/** Null when `body` can go out; otherwise the reason (also its i18n key). */
export function chatBlock(body: string, sent: ChatSent[], now: number): ChatBlock | null {
  const text = normalize(body)
  if (body.trim().length > MAX_LEN) return 'Too long'
  if (hasLink(text)) return 'No links'
  if (BAIT.some((r) => r.test(text))) return 'Looks like a scam'
  if (sent.some((s) => now - s.at < REPEAT_MS && normalize(s.body) === text)) return 'Already sent'
  if (sent.filter((s) => now - s.at < RATE_WINDOW_MS).length >= RATE_MAX) return 'Too fast · wait'
  return null
}

/** Short reason for a send the server refused (sides-app#690 codes; older servers: bad_body / rate_limited). */
export function chatRefusal(code: string, status: number): ChatBlock | 'Not allowed' | null {
  if (code === 'chat_link') return 'No links'
  if (code === 'chat_too_long') return 'Too long'
  if (code === 'chat_offensive' || code === 'bad_body') return 'Not allowed'
  if (code === 'chat_repeat') return 'Already sent'
  if (code === 'chat_rate' || code === 'rate_limited' || status === 429) return 'Too fast · wait'
  return null
}
