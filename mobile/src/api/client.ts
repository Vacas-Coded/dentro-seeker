import { parseDeployment } from '@/api/deployment'
import { hostReady } from '@/api/host'
import type {
  ApiErrorBody,
  CreatedOrder,
  Currency,
  DeploymentWallet,
  FaucetResult,
  FeedbackBody,
  Health,
  Inbox,
  Listing,
  MadeOffer,
  MeResponse,
  Order,
  PayQuote,
  SubmittedOrder,
  UsdcRates,
  WalletTokens,
} from '@/api/types'

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly body?: ApiErrorBody,
    /** Seconds from the `retry-after` header on 429. */
    readonly retryAfter?: number,
    /** `action` of the request body, so messages can be specific (e.g. the daily faucet limit). */
    readonly action?: string,
  ) {
    super(body?.reason || code)
    this.name = 'ApiError'
  }
}

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE'

let authToken: string | null = null
let authExpiresAt: string | null = null

/** Bearer token used on authenticated calls (a wallet sign-in `dw1.…` token) and when it expires (ISO date). */
export function setAuthToken(token: string | null, expiresAt: string | null = null) {
  authToken = token
  authExpiresAt = token ? expiresAt : null
}

export function getAuthToken() {
  return authToken
}

let onUnauthorized: (() => void) | null = null

/** Called when an authenticated call gets 401 (expired or revoked session). */
export function setOnUnauthorized(fn: (() => void) | null) {
  onUnauthorized = fn
}

const NOT_SESSION_401 = new Set(['bad_signature', 'challenge_expired'])

export async function apiFetch<T>(
  path: string,
  { method = 'GET', body, auth = false }: { method?: Method; body?: unknown; auth?: boolean | 'optional' } = {},
): Promise<T> {
  const headers: Record<string, string> = { accept: 'application/json' }
  if (body !== undefined) headers['content-type'] = 'application/json'
  // 'optional': send the session when there is one (e.g. feedback), never block without it.
  if (auth === 'optional') {
    if (authToken && !(authExpiresAt && Date.parse(authExpiresAt) <= Date.now()))
      headers.authorization = `Bearer ${authToken}`
  } else if (auth) {
    if (!authToken) throw new ApiError(401, 'not_signed_in')
    if (authExpiresAt && Date.parse(authExpiresAt) <= Date.now()) {
      onUnauthorized?.()
      throw new ApiError(401, 'session_expired')
    }
    headers.authorization = `Bearer ${authToken}`
  }
  // Own domain or the sides-preview fallback, chosen once at start (api/host.ts, at most ~4 s).
  const { api } = await hostReady()
  const res = await fetch(`${api}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  let json: unknown = null
  try {
    json = await res.json()
  } catch {
    // Non-JSON answer (e.g. a 404 page): handled below.
  }
  const data = json as ({ ok?: boolean } & Record<string, unknown>) | null
  if (!res.ok || !data || data.ok === false) {
    const err = (data ?? { ok: false, error: `http_${res.status}` }) as ApiErrorBody
    // A rejected claim signature (bad_signature / challenge_expired) is not a dead session: stay signed in.
    if (auth === true && res.status === 401 && !NOT_SESSION_401.has(String(err.error))) onUnauthorized?.()
    const retry = Number(res.headers.get('retry-after'))
    const action =
      body && typeof body === 'object' && 'action' in body ? String((body as { action: unknown }).action) : undefined
    throw new ApiError(
      res.status,
      String(err.error || `http_${res.status}`),
      err,
      Number.isFinite(retry) && retry > 0 ? retry : undefined,
      action,
    )
  }
  return data as T
}

const qs = (params: Record<string, string | number | undefined>) =>
  Object.entries(params)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&')

export type EventVote = 'up' | 'down'
export type EventVotes = {
  available?: boolean
  counts: Record<string, { up: number; down: number }>
  mine: Record<string, EventVote>
}

// OpenSea-style market stats (sides-app api/_market_stats.js, dentro-seeker#34). USDC, cached 60 s server-side.
export type MarketStatsBlock = {
  volume_usdc: number
  sales: number
  avg_usdc: number
  floor_usdc: number | null
  volume_24h: number
  change_24h_pct: number | null
  volume_7d: number
  change_7d_pct: number | null
  by_day: { day: string; volume_usdc: number }[]
  top_sellers: { seller_id: string; name?: string; volume_usdc: number; sales: number }[]
}
export type MarketStats = {
  ok: boolean
  updated_at: string
  global: MarketStatsBlock
  events: Record<string, MarketStatsBlock>
}

// Dentro points (sides-app api/_points.js, dentro-seeker#32). Off-chain, no cash value. Daily claim once per UTC day.
export type PointsReason = 'purchase' | 'sale' | 'daily' | 'attend' | 'organize' | string
export type PointsSummary = {
  ok: boolean
  points: number
  cash_value: false
  note: string
  daily_points: number
  claimed_today: boolean
  today: string
  history: {
    id?: number
    points: number
    reason: PointsReason
    order_id: string | null
    day: string | null
    created_at: string
  }[]
  /** Pages (sides-app api/_points.js): pass next_cursor as `before` for the next 20. Missing on older servers. */
  has_more?: boolean
  next_cursor?: string | null
}
export type PointsClaim = {
  ok: boolean
  claimed: boolean
  already: boolean
  day: string
  points: number
  balance: number
  note: string
}

/** Text the wallet signs for the daily claim (15-dic, sides-app#690). Older servers answer a plain /me (no `message`). */
export type PointsChallenge = {
  ok: boolean
  message?: string
  day?: string
  nonce?: string
  expires_at?: string
  claimed_today?: boolean
}

export type ChatMessage = {
  id: number
  kind: 'user' | 'sides' | 'system' | string
  body: string
  deleted: boolean
  at: string
  author: { id: string; name: string } | null
  mine: boolean
}

// 1:1 chat (dentro-seeker#31): rooms `dm:<uuid>:<uuid>` on sides-app /api/chat. `peer` is missing on order rooms.
export type ChatRoom = {
  room: string
  order?: string
  peer?: { id: string; name: string }
  last: { id: number; body: string; kind: string; at: string; mine: boolean }
}

export type ReportTarget = 'message' | 'user' | 'listing'

export const api = {
  health: () => apiFetch<Health>('/health'),
  // Public switches of this deployment (offers on/off…). A script, not JSON: see api/deployment.ts.
  deployment: async () => {
    const { api } = await hostReady()
    const res = await fetch(`${api}/config`)
    return res.ok ? parseDeployment(await res.text()) : null
  },

  // CoinGecko-backed (server-side) value of 1 USDC in each supported currency.
  rates: () => apiFetch<UsdcRates>('/pay?rates=1'),

  // Dry-run QR check (nothing saved): is this the right Luma check-in QR for that side event?
  checkQr: (body: { event_id: string; side_id: string; qr?: string; qr_text?: string }) =>
    apiFetch<{ verdict: string; reason: string; evt?: string }>('/listings?check=1', {
      method: 'POST',
      auth: true,
      body,
    }),

  // Sell a side-event QR or a main-event ticket (same call as the web Sell form). Idempotent per client_id.
  // `review`: Dentro checks it by hand. A ticket (kind "transfer", flow "platform") is born as a DRAFT with no price
  // («ticket first», web/sellfirst.js): it comes back with custody_email, the Dentro address the seller transfers it to
  // on Luma; nobody sees it until Dentro holds the ticket and publishListing() sets the price (feedback 92cf4ade).
  createListing: (
    body: { client_id: string; event_id: string } & (
      | { kind: 'qr'; side_id: string; qr: string; qr_text?: string; price: number; currency: Currency; note?: string }
      | { kind: 'transfer'; tier: string; draft: true; flow: 'platform'; platform: 'luma'; return_email: string }
    ),
  ) =>
    apiFetch<{ listing: Listing & { custody_email?: string | null }; review: boolean; existing?: boolean }>(
      '/listings',
      { method: 'POST', auth: true, body },
    ),

  // How a main-event ticket is handed over (public): flow "platform" = transfer it on Luma to Dentro's address.
  // With kind "qr" + side: the Luma page of that side event (url null for the test app's sample events).
  lumaInfo: (event: string, kind: 'transfer' | 'qr' = 'transfer', side?: string) =>
    apiFetch<{
      luma_only: boolean
      flow?: 'platform' | 'upload' | 'qr'
      luma?: { evt: string | null; name: string | null; url: string | null; transfer: boolean } | null
    }>(`/listings?${qs({ luma_info: 1, event, kind, side: kind === 'qr' ? side : undefined })}`),

  // Ticket first, last step: price + publish a draft once Dentro holds the ticket (409 ticket_not_in_custody before).
  publishListing: (id: string, body: { price: number; currency: Currency; note?: string }) =>
    apiFetch<{ listing: Listing; published: true }>(`/listings?${qs({ id })}`, {
      method: 'PATCH',
      auth: true,
      body: { publish: true, ...body },
    }),

  // Test app only: a sample Luma transfer email for your ticket listing, through the real custody pipeline.
  custodySim: (id: string) =>
    apiFetch<{ custody?: string }>('/listings?custody_sim=1', {
      method: 'POST',
      auth: true,
      body: { id, scenario: 'valid' },
    }),

  // Test app only: a valid sample Luma check-in QR for a side event, so the sell flow can be tried without a ticket.
  sampleQr: (event_id: string, side_id: string) =>
    apiFetch<{ text: string; qr: string; sample: true }>('/listings?sample_qr=1', {
      method: 'POST',
      auth: true,
      body: { event_id, side_id },
    }),

  listings: (event?: string) => apiFetch<{ listings: Listing[] }>(`/listings${event ? `?${qs({ event })}` : ''}`),
  myListings: () => apiFetch<{ listings: Listing[] }>('/listings?mine=1', { auth: true }),

  // Mainnet: values every token of any wallet with CoinGecko and says which can pay `need` USDC.
  walletTokens: (address: string, need?: number) => apiFetch<WalletTokens>(`/pay?${qs({ tokens: 1, address, need })}`),
  // Mainnet, read-only: Jupiter route to get `usdc` USDC out of `mint`, checked against CoinGecko. Nothing is signed.
  payQuote: (mint: string, usdc: number) =>
    apiFetch<{ quote: PayQuote }>(`/pay?${qs({ quote: 1, mint, usdc: Math.round(usdc * 100) / 100 })}`),

  orders: () => apiFetch<{ orders: Order[] }>('/orders', { auth: true }),
  order: (id: string, withQr = false) =>
    apiFetch<{ order: Order & { qr?: string } }>(`/orders?${qs({ id, qr: withQr ? 1 : undefined })}`, { auth: true }),
  // total: "You pay" as shown on screen. The server refuses (price_changed) if it would charge more, and mainnet requires
  // it (sides-app#759).
  createOrder: (listing_id: string, total: number, ticket_email?: string) =>
    apiFetch<CreatedOrder>('/orders', { method: 'POST', auth: true, body: { listing_id, total, ticket_email } }),
  submitOrder: (id: string, tx: string) =>
    apiFetch<SubmittedOrder>('/orders?action=submit', { method: 'POST', auth: true, body: { id, tx } }),
  // sides-app#665: paid after someone else (state refund_due) -> open_dispute tx; Dentro's arbiter refunds once it lands.
  refundOrder: (id: string) =>
    apiFetch<{ tx: string | null; sign_with?: string; state?: string }>('/orders?action=prepare', {
      method: 'POST',
      auth: true,
      body: { id, op: 'refund' },
    }),
  cancelOrder: (id: string) =>
    apiFetch<{ state: string }>('/orders?action=cancel', { method: 'POST', auth: true, body: { id } }),

  // Buyer "Report a problem": freezes the escrow on-chain (open_dispute). Returns a tx to sign and send with submitOrder,
  // or tx null when it was already frozen.
  reportOrder: (id: string, reason: string, detail?: string) =>
    apiFetch<{ tx: string | null; sign_with?: string; state?: string }>('/orders?action=report', {
      method: 'POST',
      auth: true,
      body: { id, reason, detail },
    }),

  // Profile (GET /api/me) and linked email / Luma account (sides-app#585: POST /api/me {action:"link"}).
  // An address is linked only after its owner types the 6-digit code sent to it (linkConfirm). Older APIs ignore the
  // link action and answer without `linked`: the app then keeps the values on the phone.
  me: () => apiFetch<MeResponse>('/me', { auth: true }),
  // Public name on Dentro (2-32 characters); works with the wallet session (PATCH /api/me).
  rename: (display_name: string) =>
    apiFetch<MeResponse>('/me', { method: 'PATCH', auth: true, body: { display_name } }),
  link: (body: { email?: string | null; luma_email?: string | null }) =>
    apiFetch<MeResponse>('/me', { method: 'POST', auth: true, body: { action: 'link', ...body } }),
  linkConfirm: (code: string) =>
    apiFetch<MeResponse>('/me', { method: 'POST', auth: true, body: { action: 'link_confirm', code } }),

  // In-app feedback, same endpoint and storage as the web's Feedback button (api/_feedback.js). Works signed out too.
  feedback: (body: FeedbackBody) => apiFetch<{ id: string }>('/feedback', { method: 'POST', auth: 'optional', body }),

  // Offer on one listing (sides-app api/_offers.js): money locked in the escrow. Sign the tx and send it with
  // submitOrder(order.id, tx). The API refuses offers on your own listing (own_listing).
  makeOffer: (id: string, amount: number, ticket_email?: string) =>
    apiFetch<MadeOffer>('/listings?offer=1', { method: 'POST', auth: true, body: { id, amount, ticket_email } }),
  withdrawOffer: (offer_id: string) =>
    apiFetch<{ offer: { id: string; status: 'held' | 'withdrawing' | 'withdrawn' } }>('/listings?offer=withdraw', {
      method: 'POST',
      auth: true,
      body: { offer_id },
    }),
  // The bell: notifications + my pending offers (test app).
  inbox: () => apiFetch<Inbox>('/me?inbox=1', { auth: true }),

  // Likes / dislikes on events (sides-app#596, dentro-seeker#35). `available:false` until the server table exists.
  eventVotes: () => apiFetch<EventVotes>('/social?votes=1', { auth: 'optional' }),
  voteEvent: (event_id: string, vote: EventVote | null) =>
    apiFetch<{ vote: EventVote | null }>('/social', {
      method: 'POST',
      auth: true,
      body: { action: 'vote', event_id, vote },
    }),

  // Points balance, today's claim and the last 20 entries (#32); `before` = next_cursor for the next page.
  // Older servers answer a plain /me (no `points`).
  points: (before?: string | null) =>
    apiFetch<PointsSummary>(`/me?${qs({ points: '1', before: before ?? undefined })}`, { auth: true }),
  claimChallenge: () =>
    apiFetch<PointsChallenge>('/me', { method: 'POST', auth: true, body: { action: 'claim_challenge' } }),
  // `signed`: the claim_challenge text and the wallet's ed25519 signature of it (base64). Older servers: no signature.
  claimPoints: (signed?: { message: string; signature: string }) =>
    apiFetch<PointsClaim>('/me', { method: 'POST', auth: true, body: { action: 'claim_points', ...signed } }),

  // Volume, sales, floor and trend per event and overall (#34). Public, no sign-in.
  stats: () => apiFetch<MarketStats>('/stats'),

  // Event chat (dentro-seeker#30): public rooms `ev:<event>` / `side:<event>:<side>` on sides-app /api/chat.
  // `before`: the page of older messages (id < before). `more` = older ones exist; older servers leave it out.
  chat: (room: string, page: { before?: number; limit?: number } = {}) =>
    apiFetch<{ room: string; messages: ChatMessage[]; more?: boolean }>(`/chat?${qs({ room, ...page })}`, {
      auth: 'optional',
    }),
  chatRooms: () => apiFetch<{ rooms: ChatRoom[] }>('/chat?rooms=1', { auth: true }),
  dmRoom: (peer: string) =>
    apiFetch<{ room: string; peer: { id: string; name: string } }>(`/chat?${qs({ dm: peer })}`, { auth: true }),
  sendChat: (room: string, body: string) =>
    apiFetch<{ message: ChatMessage }>('/chat', { method: 'POST', auth: true, body: { room, body } }),
  // Reviewed by Dentro in Admin > Reports. `target_id`: a message number, or the uuid of a listing or a person.
  report: (target_type: ReportTarget, target_id: string, reason: string) =>
    apiFetch<{ duplicate?: boolean }>('/social', {
      method: 'POST',
      auth: true,
      body: { action: 'report', target_type, target_id, reason },
    }),

  wallet: () => apiFetch<DeploymentWallet>('/wallet', { auth: true }),
  faucet: () => apiFetch<FaucetResult>('/wallet', { method: 'POST', auth: true, body: { action: 'faucet' } }),
}
