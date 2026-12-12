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

export type OrderState = 'pending' | 'paid' | 'issue' | 'dispute' | 'released' | 'refunded' | string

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

// Collection bids (sides-app api/_bids.js): "any <tier> ticket of <event>", only on Luma events with ticket transfer.
// Nothing is locked: when a seller accepts, the listing is held for the bidder until pay_until at the bid price.
export type BidStatus = 'active' | 'accepted' | 'filled' | 'lapsed' | 'cancelled' | 'expired'
export type Bid = {
  id: string
  event_id: string
  tier: string
  amount: number
  status: BidStatus
  created_at: string
  expires_at: string
  listing: string | null
  pay_until: string | null
  order: string | null
  bidder?: PublicSeller
}
export type BidBook = {
  event_id: string
  allowed: boolean
  available: boolean
  tiers: string[]
  pay_minutes: number
  bids: Bid[]
}
export type SellerBids = {
  listings: {
    listing: { id: string; event_id: string; tier: string | null; price: number }
    bids: Bid[]
    waiting: Bid | null
  }[]
}

// Per-listing offers (sides-app api/_offers.js): the money is locked in the escrow when offering.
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
