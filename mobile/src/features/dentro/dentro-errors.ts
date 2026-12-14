import { ApiError } from '@/api/client'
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
  insufficient_funds: tk('Not enough test USDC · get some free in Wallet'),
  listing_unavailable: tk('Someone else is buying this one · try another'),
  own_listing: tk("That's your own listing"),
  bad_amount: tk('Check the amount'),
  offer_at_price: tk('That is the price already · just buy it'),
  offer_too_low: tk('Offers start at half the price'),
  offer_under_collateral: tk("The offer can't be below the seller's collateral"),
  offer_pending: tk('You already have an offer on this ticket · withdraw it to change it'),
  offer_closed: tk('This offer is no longer open'),
  offer_expired: tk('This offer expired · your money came back'),
  offers_unavailable: tk('Offers are not available on this app'),
  rate_limited: tk('Too many requests · wait a moment and try again'),
  account_blocked: tk('Your account is paused by Dentro moderation'),
  tx_expired: tk('Took too long to confirm · try again'),
  tx_failed: tk('The network rejected the payment · nothing was charged'),
  no_wallet: tk('Your account has no Solana wallet yet · sign in again'),
  payments_paused: tk('Payments are paused for maintenance'),
  already_submitted: tk('Still confirming the last step · wait a few seconds'),
  no_session: tk('Session ended · sign in again'),
  not_signed_in: tk('Sign in with your wallet first'),
  missing_token: tk('Session ended · sign in again'),
  ticket_not_in_custody: tk("This ticket isn't in Dentro custody yet"),
  ticket_email_needed: tk('Add the email where you want the ticket'),
  bad_email: tk("That email doesn't look right"),
  bad_display_name: tk('Use 2 to 32 characters, without < > " \' ` &'),
  enough_test_funds: tk('You already have plenty of test USDC'),
  faucet_unavailable: tk('Not available here'),
  escrow_coming_soon: tk('Payments are coming soon'),
  over_order_limit: tk('This is above the maximum per purchase during the beta'),
  escrow_cap_reached: tk('Dentro is at its payment limit right now · try again later'),
  not_found: tk('Not found'),
  forbidden: tk('Not allowed'),
  bad_qr_image: tk('Use a PNG, JPEG or WebP picture (max 1.2 MB)'),
  qr_unreadable: tk("We couldn't find a QR in this picture · hold the phone closer so the QR is big and sharp"),
  qr_too_small: tk('The QR is too small to read safely · move closer so the QR fills most of the screen'),
  qr_not_luma: tk("This isn't a Luma check-in QR · Dentro only accepts the QR from your Luma ticket"),
  qr_not_checkin: tk('This QR links to a Luma page, not to your ticket'),
  qr_wrong_event: tk('This QR is for a different Luma event · pick the side event that matches your ticket'),
  qr_duplicate: tk('This QR is already listed or sold on Dentro · each ticket can only be sold once'),
  qr_duplicate_mine: tk('You already listed this QR'),
  qr_mismatch: tk('The QR changed while checking · scan it again'),
  qr_not_valid_on_luma: tk('Luma says this ticket is not valid'),
  bad_side: tk('Pick a side event'),
  challenge_expired: tk('The sign-in request expired · try again'),
  bad_signature: tk("The wallet signature didn't match · try again"),
  wrong_network: tk('Your wallet is on another network · switch it to devnet'),
  wrong_domain: tk('This wallet signed for another app · update Dentro and try again'),
  wallet_changed_tx: tk('Your wallet changed the payment, so Dentro could not accept it · nothing was charged'),
  bad_listing: tk('Check the price (1 to 10,000 USDC) and the side event'),
  bad_currency: tk('Pick USD, EUR, GBP or AED'),
  bad_note: tk('The note is too long (max 280 characters)'),
  too_many_listings: tk('You have 50 tickets on sale · remove one first'),
  no_sample_for_side: tk('No sample QR for this side event · pick another one'),
  dispute_window_closed: tk('Too late to report: the seller has already been paid'),
  photo_required: tk('Add a photo to this report on the Dentro web app'),
  escrow_closed: tk('This payment is already closed'),
  bad_state: tk('This ticket can not be reported right now'),
  bad_tier: tk('Pick a ticket type'),
  bad_return_email: tk('Add the email of your Luma account'),
  ticket_upload_needed: tk('Tickets for this event are handed over as a file \u00b7 sell it on the Dentro web app'),
  luma_needs_qr: tk("This event's Luma tickets can't be transferred \u00b7 sell its QR instead"),
  custody_not_open: tk('Ticket handover is not open yet on this app'),
  tickets_not_sold_for_this_event: tk('Only side-event tickets are sold for this event'),
  faucet_failed: tk('Devnet did not confirm the test USDC · try again in a minute (devnet is sometimes busy)'),
  session_expired: tk('Your session expired · sign in again with your wallet (one tap, nothing is paid)'),
  price_feed_unavailable: tk('CoinGecko prices are not available right now · try again in a minute'),
  price_feed_needs_key: tk('CoinGecko prices are not available right now · try again in a minute'),
}

export const OFFLINE_TEXT = tk("You're offline or Dentro can't be reached · check your connection and try again")

function hours(seconds: number) {
  const h = Math.ceil(seconds / 3600)
  return h <= 1 ? t('in about an hour') : t('in about {h} hours', { h })
}

export function errorText(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === 'rate_limited' && error.action === 'faucet') {
      return t('You already got test USDC 3 times today · try again {when}', { when: hours(error.retryAfter ?? 3600) })
    }
    if (error.status >= 500 && error.code.startsWith('http_'))
      return t('Dentro is having a problem · try again in a minute')
    if (error.status === 401 && !ERR[error.code]) return t(ERR.session_expired)
    return (ERR[error.code] && t(ERR[error.code])) || error.body?.reason || error.code.replace(/_/g, ' ')
  }
  if (isNetworkError(error)) return t(OFFLINE_TEXT)
  if (isWalletNotFound(error)) return t(WALLET_NOT_FOUND_TEXT)
  if (isWalletTimeout(error)) return t('The wallet took too long to answer · open it and try again')
  if (isWalletCancelled(error)) return t('Cancelled in the wallet · nothing was signed or paid')
  const m = formatError(error)
  if (ERR[m]) return t(ERR[m])
  return m
}
