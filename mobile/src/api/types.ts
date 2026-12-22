// Response shapes of the Dentro API (see mobile/API-MAP.md). Only the fields the app uses are typed strictly.

export type ApiOk<T> = { ok: true } & T
export type ApiErrorBody = { ok: false; error: string; reason?: string; [key: string]: unknown }

export type Currency = 'USD' | 'EUR' | 'AED' | 'GBP'

export type Health = {
  ok: boolean
  provider: string
  configured: boolean
  reachable: boolean
  slot?: number
  network: string
  escrow?: unknown
}

export type UsdcRates = {
  usdc: { usd: number; eur: number; aed: number; gbp: number }
  updated_at: number
  source: 'coingecko'
  plan: 'public' | 'demo' | 'pro'
  mainnet_swap: boolean
  max_swap_usd: number
}

export type PublicSeller = { id: string; name: string | null; since?: string; u?: number; d?: number; sales?: number }

export type Listing = {
  id: string
  event_id: string
  kind: 'qr' | 'transfer'
  side_id: string | null
  tier: string | null
  price_usdc: number
  currency: Currency | null
  price_fiat: number | null
  custody: string | null
  status: string
  note: string | null
  created_at: string
  qr_verdict?: string | null
  custody_flow?: string | null
  custody_platform?: string | null
  /** Mine only: ticket-first draft (not public, no price yet), its Dentro address and why custody is in review. */
  draft?: boolean
  /** Mine only (sides-app#665): pending_custody | review | ready | live | sold | removed. Not public before Dentro holds it. */
  custody_state?: string
  custody_email?: string | null
  custody_reason?: string | null
  seller: PublicSeller
  luma?: { evt: string; name: string; url: string; transfer: boolean } | false
  collateral?: unknown
}

export type TokenStatus =
  'usdc' | 'ok' | 'over_beta_limit' | 'not_enough' | 'low_liquidity' | 'unreliable' | 'no_liquidity_data' | 'no_price'

export type WalletToken = {
  mint: string
  amount: number
  decimals: number
  symbol: string | null
  name: string | null
  image: string | null
  price_usd: number | null
  price_source: string | null
  onchain_price_usd: number | null
  aggregated_price_usd: number | null
  liquidity_usd: number | null
  volume_24h_usd: number | null
  /** CoinGecko 24 h price change in % (sides-app#574); absent on older API deployments. */
  change_24h_pct?: number | null
  pool: { address: string; name: string; liquidity_usd: number } | null
  value_usd: number | null
  status: TokenStatus
  reason: string
  estimate_in: number | null
  data_source: string | null
}

/** GET /api/pay?quote=1 (read-only Jupiter quote, exact USDC out, checked against CoinGecko). */
export type PayQuote = {
  mint: string
  symbol: string | null
  usdc_out: number
  in_amount: number
  in_max: number
  price_impact: number
  cost_usd: number
  overpay: number
  price_usd: number
  route: string[]
  slippage_bps: number
  ok: boolean
  reason: string
}

export type WalletTokens = {
  network: 'solana-mainnet'
  address: string
  need_usdc: number
  rules: Record<string, number>
  plan: string
  sources: Record<string, string>
  sol: number
  sol_usd: number | null
  tokens: WalletToken[]
  hidden: number
  onchain_error?: string | null
}

// refund_due (sides-app#665): paid after someone else; no ticket, the buyer gets the money back.
export type OrderState = 'pending' | 'paid' | 'issue' | 'dispute' | 'released' | 'refunded' | 'refund_due' | string

export type Order = {
  id: string
  role: 'buyer' | 'seller'
  state: OrderState
  price: number
  currency: Currency | null
  price_fiat: number | null
  created_at: string
  paid_at: string | null
  network: string
  tx_sig: string | null
  confirming: boolean
  listing: {
    id: string
    event_id: string
    kind: 'qr' | 'transfer'
    side_id: string | null
    tier: string | null
    note: string | null
  }
  [key: string]: unknown
}

// POST /orders returns a legacy Transaction (base64) already partially signed by the Dentro operator (fee payer).
// The buyer adds their signature with MWA signTransactions and sends it back with POST /orders?action=submit.
export type CreatedOrder = {
  order: Order & { total: number; fee_buyer: number; fee_network: number; expires_at: string }
  tx: string
  sign_with: string
}

export type SubmittedOrder = { state: OrderState; sig: string; url: string }

export type FaucetResult = { network: string; sig: string; url: string; usdc: number; confirming: boolean }

export type DeploymentWallet = { network: string; address: string | null; usdc: number; sol: number; mint: string }

export type PendingLink = { address: string; expires_at: string; resend_at: string }

/** GET/POST /api/me. `linked` only exists on APIs with the link action (sides-app#585). */
export type MeResponse = {
  ok: true
  profile: { id: string; display_name: string | null; email: string | null; solana_address: string | null } | null
  linked?: { email: string | null; luma_email: string | null }
  /** Answer to {action:"link"}: a code is on its way to that address and nothing is linked yet. */
  pending?: PendingLink
  /** Name changes left (sides-app api/_names.js): 1, then 0 after the one change. Missing on older servers. */
  name_changes_left?: number
}

/** POST /api/feedback (api/_feedback.js). */
export type FeedbackBody = {
  text: string
  image?: string
  kind?: 'bug' | 'idea' | 'text'
  screen: string
  url?: string
  device: { ua: string; w: number; h: number; dpr: number; touch: boolean; lang: string; tz: string }
  meta: { version: string; account: string; errors: string[] }
  client_at: string
}

// Per-listing offers (sides-app api/_offers.js): the money is locked in the escrow when offering. Same shapes as PR #21.
export type MadeOffer = {
  offer: { amount: number; fee_buyer: number; fee_network: number; total: number; expires_at: string }
  order: { id: string; total: number; escrow_order: string }
  tx: string
  sign_with: string
}
export type MyOffer = { id: string; listing: string; amount: number; locked: number | null; expires_at: string | null }
export type InboxItem = {
  id: number
  kind: string
  title: string
  body: string | null
  link: string | null
  at: string
  read: boolean
  offer?: { id: string; status: string; amount: number; listing: string; expires_at: string | null; locked: boolean }
}
export type Inbox = { items: InboxItem[]; unread: number; my_offers: MyOffer[] }
