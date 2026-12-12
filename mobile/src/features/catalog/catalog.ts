import type { Listing } from '@/api/types'
import { EVENTS, type CatalogEvent } from '@/features/catalog/catalog-data'
import { locale, t } from '@/i18n/i18n'

export { EVENTS, type CatalogEvent }

export const EVENT_IDS = Object.keys(EVENTS).sort((a, b) => Date.parse(EVENTS[a].start) - Date.parse(EVENTS[b].start))

export function eventOf(id: string): CatalogEvent | null {
  return Object.prototype.hasOwnProperty.call(EVENTS, id) ? EVENTS[id] : null
}

/** Same naming as api/_catalog.js itemName(): side-event QR or ticket tier. */
export function itemName(l: Pick<Listing, 'event_id' | 'kind' | 'side_id' | 'tier'>) {
  const e = eventOf(l.event_id)
  if (!e) return t('Listing')
  return l.kind === 'qr'
    ? `${(l.side_id && e.sides[l.side_id]) || t('Side event')} · QR`
    : `${l.tier || t('Ticket')} · ${e.name}`
}

export function eventDates(e: CatalogEvent) {
  const opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }
  const start = new Date(e.start)
  const lastDay = new Date(Date.parse(e.end) - 1)
  return `${start.toLocaleDateString(locale(), opts)} – ${lastDay.toLocaleDateString(locale(), { ...opts, year: 'numeric' })}`
}

// Buyer cost, same maths as web/app.js buyCost(): 2.5% Dentro fee + fixed network fee (0.05 USDC on the test app).
export const FEE_BUYER = 0.025
export const NETWORK_FEE = 0.05

export function buyCost(price: number) {
  const u = Math.round(price * 100) * 1e4
  const fu = Math.floor((u * Math.round(FEE_BUYER * 1e4)) / 1e4)
  const nu = Math.round(NETWORK_FEE * 1e6)
  return { fee: fu / 1e6, net: nu / 1e6, fees: (fu + nu) / 1e6, tot: (u + fu + nu) / 1e6 }
}
