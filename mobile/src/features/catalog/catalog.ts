import { IS_MAINNET } from '@/api/config'
import type { Listing } from '@/api/types'
import { EVENTS as ALL_EVENTS, type CatalogEvent } from '@/features/catalog/catalog-data'
import { withoutSamples } from '@/features/catalog/sample-sides'
import { locale, t } from '@/i18n/i18n'

export type { CatalogEvent }

export const EVENTS = IS_MAINNET ? withoutSamples(ALL_EVENTS) : ALL_EVENTS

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

// Buyer cost, same maths as web/app.js buyCost(): 2.5% Dentro fee + the server's fixed network fee (api/deployment.ts).
export const FEE_BUYER = 0.025

export function buyCost(price: number, networkFee: number) {
  const u = Math.round(price * 100) * 1e4
  const fu = Math.floor((u * Math.round(FEE_BUYER * 1e4)) / 1e4)
  const nu = Math.round(networkFee * 1e6)
  return { fee: fu / 1e6, net: nu / 1e6, fees: (fu + nu) / 1e6, tot: (u + fu + nu) / 1e6 }
}
