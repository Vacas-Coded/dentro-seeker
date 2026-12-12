import { ApiError } from '@/api/client'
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
  insufficient_funds: 'Not enough test USDC · get some free in Wallet',
  listing_unavailable: 'Someone else is buying this one · try another',
  own_listing: "That's your own listing",
  rate_limited: 'Too many requests · wait a moment and try again',
  account_blocked: 'Your account is paused by Dentro moderation',
  tx_expired: 'Took too long to confirm · try again',
  tx_failed: 'The network rejected the payment · nothing was charged',
  no_wallet: 'Your account has no Solana wallet yet · sign in again',
  payments_paused: 'Payments are paused for maintenance',
  already_submitted: 'Still confirming the last step · wait a few seconds',
  no_session: 'Session ended · sign in again',
  not_signed_in: 'Sign in with your wallet first',
  missing_token: 'Session ended · sign in again',
  ticket_not_in_custody: "This ticket isn't in Dentro custody yet",
  ticket_email_needed: 'Add the email where you want the ticket',
  bad_email: "That email doesn't look right",
  enough_test_funds: 'You already have plenty of test USDC',
  faucet_unavailable: 'Not available here',
  escrow_coming_soon: 'Payments are coming soon',
  over_order_limit: 'This is above the maximum per purchase during the beta',
  escrow_cap_reached: 'Dentro is at its payment limit right now · try again later',
  not_found: 'Not found',
  forbidden: 'Not allowed',
  bad_qr_image: 'Use a PNG, JPEG or WebP picture (max 1.2 MB)',
  qr_unreadable: "We couldn't find a QR in this picture · hold the phone closer so the QR is big and sharp",
  qr_too_small: 'The QR is too small to read safely · move closer so the QR fills most of the screen',
  qr_not_luma: "This isn't a Luma check-in QR · Dentro only accepts the QR from your Luma ticket",
  qr_not_checkin: 'This QR links to a Luma page, not to your ticket',
  qr_wrong_event: 'This QR is for a different Luma event · pick the side event that matches your ticket',
  qr_duplicate: 'This QR is already listed or sold on Dentro · each ticket can only be sold once',
  qr_duplicate_mine: 'You already listed this QR',
  qr_mismatch: 'The QR changed while checking · scan it again',
  qr_not_valid_on_luma: 'Luma says this ticket is not valid',
  bad_side: 'Pick a side event',
  challenge_expired: 'The sign-in request expired · try again',
  bad_signature: "The wallet signature didn't match · try again",
  wrong_network: 'Your wallet is on another network · switch it to devnet',
  wrong_domain: 'This wallet signed for another app · update Dentro and try again',
  wallet_changed_tx: 'Your wallet changed the payment, so Dentro could not accept it · nothing was charged',
  bad_listing: 'Check the price (1 to 10,000 USDC) and the side event',
  bad_currency: 'Pick USD, EUR, GBP or AED',
  bad_note: 'The note is too long (max 280 characters)',
  too_many_listings: 'You have 50 tickets on sale · remove one first',
  no_sample_for_side: 'No sample QR for this side event · pick another one',
  dispute_window_closed: 'Too late to report: the seller has already been paid',
  photo_required: 'Add a photo to this report on the Dentro web app',
  escrow_closed: 'This payment is already closed',
  bad_state: 'This ticket can not be reported right now',
  tickets_not_sold_for_this_event: 'Only side-event tickets are sold for this event',
  faucet_failed: 'Devnet did not confirm the test USDC · try again in a minute (devnet is sometimes busy)',
  session_expired: 'Your session expired · sign in again with your wallet (one tap, nothing is paid)',
  price_feed_unavailable: 'CoinGecko prices are not available right now · try again in a minute',
  price_feed_needs_key: 'CoinGecko prices are not available right now · try again in a minute',
}

export const OFFLINE_TEXT = "You're offline or Dentro can't be reached · check your connection and try again"

function hours(seconds: number) {
  const h = Math.ceil(seconds / 3600)
  return h <= 1 ? 'in about an hour' : `in about ${h} hours`
}

export function errorText(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === 'rate_limited' && error.action === 'faucet') {
      return `You already got test USDC 3 times today · try again ${hours(error.retryAfter ?? 3600)}`
    }
    if (error.status >= 500 && error.code.startsWith('http_'))
      return 'Dentro is having a problem · try again in a minute'
    if (error.status === 401 && !ERR[error.code]) return ERR.session_expired
    return ERR[error.code] || error.body?.reason || error.code.replace(/_/g, ' ')
  }
  if (isNetworkError(error)) return OFFLINE_TEXT
  if (isWalletNotFound(error)) return WALLET_NOT_FOUND_TEXT
  if (isWalletTimeout(error)) return 'The wallet took too long to answer · open it and try again'
  if (isWalletCancelled(error)) return 'Cancelled in the wallet · nothing was signed or paid'
  const m = formatError(error)
  if (ERR[m]) return ERR[m]
  return m
}
