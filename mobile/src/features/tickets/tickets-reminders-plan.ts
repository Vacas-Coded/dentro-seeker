// Pure plan of the local ticket reminders (no React, no imports): `npm test` runs scripts/test-reminders-plan.mjs on it.

/** i18n key marker (scripts/test-i18n.mjs checks every tk() string has Spanish); the scheduler translates it with t(). */
const tk = (s: string) => s

const H = 3_600_000

/** Prefix of every reminder identifier: sync cancels scheduled ones with this prefix that are no longer planned. */
export const REMINDER_PREFIX = 'dentro-ticket:'

/** Buyer orders that still hold a usable ticket (same set as ACTIVE in tickets-data-access). */
const LIVE = new Set(['paid', 'issue', 'dispute'])

export type ReminderKind = 'h24' | 'h2' | 'after'

export type PlannedReminder = {
  /** Deterministic per ticket + kind, so scheduling again replaces instead of duplicating. */
  id: string
  orderId: string
  kind: ReminderKind
  /** Epoch ms when it fires. */
  at: number
  title: string
  /** English i18n key. */
  body: string
}

export type ReminderOrder = {
  id: string
  role: string
  state: string
  listing: { event_id: string; kind: string; side_id: string | null }
}

export type ReminderEvent = {
  name: string
  start: string
  end: string
  sides: Record<string, string>
  sideDays: Record<string, string | null>
}

/**
 * When a ticket's event starts and ends. A side-event QR only has a day: it takes the main event's clock time (the
 * catalogue's local midnight) and lasts that day. Null when the event is unknown or the dates do not parse.
 */
export function ticketWindow(o: ReminderOrder, e: ReminderEvent | null) {
  if (!e) return null
  const day = o.listing.kind === 'qr' && o.listing.side_id ? e.sideDays[o.listing.side_id] : null
  if (day) {
    const start = Date.parse(`${day}T${e.start.slice(11) || '00:00:00Z'}`)
    const title = (o.listing.side_id && e.sides[o.listing.side_id]) || e.name
    return Number.isFinite(start) ? { start, end: start + 24 * H, dayOnly: true, title } : null
  }
  const start = Date.parse(e.start)
  const end = Date.parse(e.end)
  if (!Number.isFinite(start)) return null
  return { start, end: Number.isFinite(end) && end > start ? end : start + 3 * H, dayOnly: false, title: e.name }
}

/**
 * Reminders for the buyer's live tickets: 24 h and 2 h before the start and an "All good?" the morning after the end
 * (end + 10 h; the catalogue ends at local midnight). A side event with only a day gets one "Tomorrow" the evening before
 * (start − 6 h) instead of the 24 h / 2 h pair. Only times still in the future are returned.
 */
export function planReminders(
  orders: ReminderOrder[],
  eventOf: (id: string) => ReminderEvent | null,
  now: number,
): PlannedReminder[] {
  const out: PlannedReminder[] = []
  for (const o of orders) {
    if (o.role !== 'buyer' || !LIVE.has(o.state)) continue
    const w = ticketWindow(o, eventOf(o.listing.event_id))
    if (!w) continue
    const add = (kind: ReminderKind, at: number, body: string) => {
      if (at > now) out.push({ id: `${REMINDER_PREFIX}${o.id}:${kind}`, orderId: o.id, kind, at, title: w.title, body })
    }
    if (w.dayOnly) add('h24', w.start - 6 * H, tk('Tomorrow'))
    else {
      add('h24', w.start - 24 * H, tk('Starts in 24 h'))
      add('h2', w.start - 2 * H, tk('Starts in 2 h'))
    }
    add('after', w.end + 10 * H, tk('All good? Tap to open your ticket.'))
  }
  return out.sort((a, b) => a.at - b.at)
}

/** True when some planned reminder is still to come (the first time, the app asks for notification permission). */
export function needsPermission(plan: PlannedReminder[]) {
  return plan.some((r) => r.kind !== 'after')
}
