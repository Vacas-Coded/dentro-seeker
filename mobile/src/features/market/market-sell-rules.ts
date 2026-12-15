// Pure rules of the Sell form (no React, no imports): `npm test` runs scripts/test-sell-rules.mjs on them.

/** i18n key marker (scripts/test-i18n.mjs checks every tk() string has Spanish); the screen translates it with t(). */
const tk = (s: string) => s

/** Price typed by the seller: "12,5", "1.200,50", "1,200.50", "50 €". NaN when it is not a number. */
export function parsePrice(s: string): number {
  const v = s.replace(/[^\d.,]/g, '')
  if (!/\d/.test(v)) return NaN
  const dec = Math.max(v.lastIndexOf('.'), v.lastIndexOf(','))
  if (dec < 0) return Number(v)
  // One kind of separator: once = decimal point, repeated = thousands. Both kinds: the last one is the decimal point.
  const sep = v[dec]
  const other = sep === '.' ? ',' : '.'
  if (!v.includes(other)) return v.split(sep).length === 2 ? Number(v.replace(sep, '.')) : Number(v.split(sep).join(''))
  return Number(v.slice(0, dec).replace(/[.,]/g, '') + '.' + v.slice(dec + 1))
}

/**
 * What still blocks "Sell" (feedback 132eca80: the button was disabled with no reason), as an English i18n key of 1-3
 * words, or null when it can be published. Ticket = main-event ticket handed over on Luma (ticket first: Dentro must
 * hold it before the price unlocks, feedback 92cf4ade); otherwise a side-event QR, which must be attached.
 */
export function sellBlocker(s: {
  ticket: boolean
  infoLoading?: boolean
  infoError?: string | null
  noAppFlow?: boolean
  emailOk?: boolean
  draft?: { custody: string | null } | null
  qr?: boolean
  price: string
  rate?: number | null
  ratesError?: boolean
  usdc?: number | null
}): string | null {
  if (s.ticket) {
    if (s.infoError === 'event_tickets_not_open') return tk('Tickets not open')
    if (s.infoError) return tk('Try again')
    if (s.infoLoading) return tk('Loading...')
    if (s.noAppFlow) return tk('Sell on web')
    if (!s.draft) return s.emailOk ? null : tk('Add your Luma email')
    if (s.draft.custody === 'review') return tk('In review')
    if (s.draft.custody !== 'held') return tk('Waiting for ticket')
  } else if (!s.qr) return tk('Add the QR')
  if (!s.price.trim()) return tk('Add a price')
  if (!(parsePrice(s.price) > 0)) return tk('Invalid price')
  if (!s.rate) return s.ratesError ? tk('No rate · retry') : tk('Loading...')
  if (s.usdc == null || s.usdc < 1 || s.usdc > 10_000) return tk('1–10,000 USDC')
  return null
}

const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

/** Events whose name or city contain every word typed (no accents, no case), best first, at most `max`. */
export function searchEvents<T extends { title: string; city: string }>(items: T[], query: string, max = 8): T[] {
  const words = fold(query).split(/\s+/).filter(Boolean)
  if (!words.length) return []
  return items
    .map((it) => ({ it, name: fold(it.title), hay: fold(`${it.title} ${it.city}`) }))
    .filter((x) => words.every((w) => x.hay.includes(w)))
    .sort((a, b) => Number(!a.name.startsWith(words[0])) - Number(!b.name.startsWith(words[0])))
    .slice(0, max)
    .map((x) => x.it)
}

/** Dropdown of the event search (feedback Redox 15-Dec, #93): every event A-Z (no accents, no case) when nothing is
 * typed, otherwise only the events whose name or city contain every word typed, still A-Z. */
export function eventDropdown<T extends { title: string; city: string }>(items: T[], query: string): T[] {
  const words = fold(query).split(/\s+/).filter(Boolean)
  return items
    .filter((it) => words.every((w) => fold(`${it.title} ${it.city}`).includes(w)))
    .sort((a, b) => fold(a.title).localeCompare(fold(b.title)))
}
