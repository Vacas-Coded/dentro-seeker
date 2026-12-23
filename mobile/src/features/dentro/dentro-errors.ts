import { ApiError } from '@/api/client'
import { IS_MAINNET } from '@/api/config'
import { t, tk } from '@/i18n/i18n'
import { formatError } from '@/features/wallet/util/format-error'
import {
  isNetworkError,
  isWalletCancelled,
  isWalletNotFound,
  isWalletTimeout,
  WALLET_NOT_FOUND_TEXT,
} from '@/features/wallet/util/wallet-errors'

// Same plain-English copy as the web app (web/real.js ERR), test-app wording.
const ERR: Record<string, string> = {
  insufficient_funds: IS_MAINNET ? tk('Not enough USDC') : tk('Not enough USDC · top up in Profile › Wallet'),
  listing_unavailable: tk('Being bought · try another'),
  listing_sold: tk('Sold to someone else · not charged'),
  already_paid: tk('Already paid · here it is'),
  payment_confirming: tk("Confirming · don't pay again"),
  someone_paying: tk('Someone is paying · wait'),
  own_listing: tk("That's your own listing"),
  bad_amount: tk('Check the amount'),
  no_route: tk('No route · try another token'),
  router_busy: tk('Router busy · retry'),
  router_unreachable: tk('Router busy · retry'),
  offer_at_price: tk('Already the price · buy it'),
  offer_too_low: tk('Min offer: half price'),
  offer_under_collateral: tk('Below seller collateral'),
  offer_pending: tk('Offer exists · withdraw first'),
  offer_closed: tk('Offer closed'),
  offer_expired: tk('Offer expired · refunded'),
  offers_unavailable: tk('Offers unavailable'),
  rate_limited: tk('Too many requests · wait'),
  account_blocked: tk('Account paused'),
  name_locked: tk('Name is final'),
  tx_expired: tk('Timed out · retry'),
  tx_failed: tk('Payment rejected · not charged'),
  no_wallet: tk('No wallet · sign in again'),
  payments_paused: tk('Payments paused'),
  already_submitted: tk('Confirming · wait'),
  no_session: tk('Session ended · sign in'),
  not_signed_in: tk('Sign in first'),
  missing_token: tk('Session ended · sign in'),
  ticket_not_in_custody: tk('Not in custody yet'),
  ticket_email_needed: tk('Add an email'),
  bad_email: tk('Invalid email'),
  // linking an email with a code (sides-app#585)
  link_code_off: tk('Email codes not ready yet'),
  luma_link_unavailable: tk('Email codes not ready yet'),
  code_just_sent: tk('Code just sent · wait 1 min'),
  code_not_sent: tk('Code not sent · retry'),
  bad_code: tk('6 digits'),
  wrong_code: tk('Wrong code'),
  code_expired: tk('Code expired · ask for another'),
  too_many_attempts: tk('Too many tries · ask for another'),
  try_again: tk('Not saved · retry'),
  email_taken: tk('Email of another account'),
  bad_display_name: tk('2–32 chars, no < > " \' ` &'),
  enough_test_funds: tk('Enough test USDC'),
  faucet_unavailable: tk('Not available here'),
  escrow_coming_soon: tk('Payments are coming soon'),
  over_order_limit: tk('Above beta limit'),
  escrow_cap_reached: tk('Payment limit · try later'),
  not_found: tk('Not found'),
  forbidden: tk('Not allowed'),
  bad_qr_image: tk('PNG, JPEG or WebP · max 1.2 MB'),
  qr_unreadable: tk('No QR found · move closer'),
  qr_too_small: tk('QR too small · move closer'),
  qr_not_luma: tk('Not a Luma check-in QR'),
  qr_not_checkin: tk('Luma page, not a ticket'),
  qr_wrong_event: tk('Other Luma event · change event'),
  qr_duplicate: tk('Already listed or sold'),
  qr_duplicate_mine: tk('Already listed'),
  qr_mismatch: tk('QR changed · scan again'),
  qr_not_valid_on_luma: tk('Luma: ticket not valid'),
  bad_side: tk('Pick a side event'),
  challenge_expired: tk('Sign-in expired · retry'),
  bad_signature: tk('Signature mismatch · retry'),
  wrong_network: IS_MAINNET ? tk('Wrong network · use mainnet') : tk('Wrong network · use devnet'),
  wrong_domain: tk("Other app's signature · update Dentro"),
  tx_not_allowed: tk('Unexpected payment · not signed'),
  price_changed: tk('Price changed · reload'),
  wallet_changed_tx: tk('Payment altered · not charged'),
  bad_listing: tk('Price 1–10,000 USDC · check event'),
  bad_currency: tk('USD, EUR, GBP or AED'),
  bad_note: tk('Note too long · max 280'),
  too_many_listings: tk('50 on sale · remove one'),
  no_sample_for_side: tk('No sample QR · pick another'),
  dispute_window_closed: tk('Too late · seller paid'),
  photo_required: tk('Add photo on the web'),
  escrow_closed: tk('Payment closed'),
  bad_state: tk("Can't report now"),
  bad_tier: tk('Pick a ticket type'),
  bad_return_email: tk('Add your Luma email'),
  ticket_upload_needed: tk('File ticket · sell on web'),
  luma_needs_qr: tk('Not transferable · sell the QR'),
  custody_not_open: tk('Handover not open yet'),
  tickets_not_sold_for_this_event: tk('Side events only'),
  faucet_failed: tk('Devnet busy · retry in 1 min'),
  session_expired: tk('Session expired · sign in again'),
  price_feed_unavailable: tk('Prices unavailable · retry soon'),
  price_feed_needs_key: tk('Prices unavailable · retry soon'),
  // The rest of the codes a purchase, an offer, a sale or a report can answer (sides-app api/, 23-Dec): without a text
  // here the app showed the raw code.
  collateral_changed: tk('Collateral changed · check again'),
  escrow_unavailable: tk('Escrow not answering · retry'),
  payments_misconfigured: tk('Payments paused'),
  payments_not_configured: tk('Payments paused'),
  db_unreachable: tk('Server busy · retry soon'),
  privy_unreachable: tk('Server busy · retry soon'),
  tx_mismatch: tk('Payment altered · not charged'),
  bad_tx: tk('Payment altered · not charged'),
  not_signed: tk('Not signed · retry'),
  too_many_pending: tk('3 purchases open · finish one'),
  listing_reserved: tk('Someone is paying · wait'),
  not_found_or_sold: tk('Sold or removed'),
  ticket_duplicate: tk('Already listed'),
  event_not_on_luma: tk('Tickets not on Luma'),
  event_tickets_not_open: tk('Not open for sale yet'),
  luma_link_needed: tk("Paste the event's Luma link"),
  luma_link_other_event: tk('Luma event of another city or week'),
  price_under_collateral: tk('Price below your collateral'),
  bad_price: tk('Price 1–10,000'),
  upload_failed: tk('Photo not uploaded · retry'),
  // Chat refused by the server (sides-app#690); the chat screens show the short form (chat-filter.ts chatRefusal).
  chat_link: tk('No links'),
  chat_too_long: tk('Too long'),
  chat_offensive: tk('Not allowed'),
  chat_repeat: tk('Already sent'),
  chat_rate: tk('Too fast · wait'),
  // Daily points claim signed by the wallet (sides-app#690).
  signature_required: tk('Update Dentro'),
  bad_message: tk('Claim failed · retry'),
  bad_nonce: tk('Claim failed · retry'),
  wrong_day: tk('New day · retry'),
  wallet_mismatch: tk('Other wallet · switch back'),
}

// Same code, other meaning when claiming points (the claim text expires, not the sign-in).
const CLAIM_ERR: Record<string, string> = {
  challenge_expired: tk('Expired · retry'),
}

export const OFFLINE_TEXT = tk('Offline · check connection')

function hours(seconds: number) {
  const h = Math.ceil(seconds / 3600)
  return h <= 1 ? t('in about an hour') : t('in about {h} hours', { h })
}

export function errorText(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === 'rate_limited' && error.action === 'faucet') {
      return t('3/3 today · retry {when}', { when: hours(error.retryAfter ?? 3600) })
    }
    if (error.action === 'claim_points' && CLAIM_ERR[error.code]) return t(CLAIM_ERR[error.code])
    if (error.status >= 500 && error.code.startsWith('http_')) return t('Server error · retry soon')
    if (error.status === 401 && !ERR[error.code]) return t(ERR.session_expired)
    return (ERR[error.code] && t(ERR[error.code])) || error.body?.reason || error.code.replace(/_/g, ' ')
  }
  if (isNetworkError(error)) return t(OFFLINE_TEXT)
  if (isWalletNotFound(error)) return t(WALLET_NOT_FOUND_TEXT)
  if (isWalletTimeout(error)) return t('Wallet timed out · retry')
  if (isWalletCancelled(error)) return t('Cancelled · nothing signed')
  const m = formatError(error)
  if (ERR[m]) return t(ERR[m])
  return m
}
