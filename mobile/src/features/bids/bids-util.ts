import { Alert } from 'react-native'

import { ApiError } from '@/api/client'
import { errorText } from '@/features/dentro/dentro-errors'

// Errors of bids and offers (sides-app api/_bids.js, api/_offers.js), same tone as dentro-errors.ts.
const ERR: Record<string, string> = {
  bids_not_allowed: 'Bids are only for Luma events with ticket transfer · open a listing and make an offer',
  bids_unavailable: 'Bids are not available on this app yet',
  bids_blocked: 'Your bids are paused: 2 accepted bids were not paid in the last 30 days',
  bid_exists: 'You already bid on this ticket type · cancel that bid to change it',
  too_many_bids: 'You have 10 live bids · cancel one first',
  bid_closed: 'This bid is no longer open',
  bid_not_for_listing: "This bid doesn't match that ticket",
  own_bid: "That's your own bid",
  bad_tier: 'Pick a ticket type',
  bad_amount: 'Check the amount (1 to 10,000 USDC)',
  event_over: 'This event is over',
  listing_reserved: 'This ticket is held for another buyer right now',
  offer_at_price: 'That is the price already · just buy it',
  offer_too_low: 'Offers start at half the price',
  offer_under_collateral: "The offer can't be below the seller's collateral",
  offer_pending: 'You already have an offer on this ticket · withdraw it to change it',
  offer_closed: 'This offer is no longer open',
  offer_expired: 'This offer expired · the buyer got their money back',
  offers_unavailable: 'Offers are not available on this app',
}

export function bidErrorText(e: unknown) {
  return e instanceof ApiError && ERR[e.code] ? ERR[e.code] : errorText(e)
}

/** true while an ISO date is still ahead. */
export function isAhead(iso: string | null) {
  return !!iso && Date.parse(iso) > Date.now()
}

/** "in 3 d" / "in 5 h" / "in 12 min" until an ISO date. */
export function timeLeft(iso: string | null) {
  const ms = iso ? Date.parse(iso) - Date.now() : 0
  if (!(ms > 0)) return 'now'
  const m = Math.ceil(ms / 6e4)
  return m < 60 ? `in ${m} min` : m < 48 * 60 ? `in ${Math.round(m / 60)} h` : `in ${Math.round(m / 1440)} d`
}

/** Selling never happens on the first tap (Redox feedback 03ff076d): a native confirm first. */
export function confirmAction(title: string, body: string, yes: string, onYes: () => void) {
  Alert.alert(title, body, [
    { text: 'Cancel', style: 'cancel' },
    { text: yes, onPress: onYes },
  ])
}
