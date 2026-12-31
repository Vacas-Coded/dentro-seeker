// Signed-in end-to-end test of the Seeker app's API calls, on the test app (sides-preview, Solana devnet only).
//
// Replays the exact request sequence of the app (src/api/client.ts, src/api/wallet-auth.ts and the features that call
// them) with a real devnet keypair standing in for the wallet: what MWA signIn / signTransactions would return is
// produced locally with the same byte layout (SIWS text from the challenge fields, partial signature merged next to the
// server's one, base64 wire transaction).
//
//   sign in (SIWS) → TEST display name → faucet → buy a TEST ticket into escrow → My tickets (order + QR)
//   → make an offer + withdraw it → sell (sample QR → listing → remove it) → profile link email/Luma → chat
//   → signed daily points claim + chat paging + link refused (sides-app#690) → feedback.
//
// Wallet: ONE dedicated test wallet, never in the repo. E2E_WALLET = JSON array of the 64 secret-key bytes (CI secret)
// or E2E_WALLET_FILE = path to such a file. Missing → the script exits 0 with a notice (forks, PRs without secrets).
// The two tickets it buys and offers on are its own: a second TEST wallet (derived from the first, the same seller as
// e2e-payments) lists them at 4 and 10 USDC and removes what is left at the end. Never someone else's listing: until
// 30-dic every run bought the cheapest one of the shared test market, which emptied it and then ran out of test USDC.
// Refuses anything that is not devnet. Output: one line per step + a JSON summary (E2E_REPORT=path to save it).
//
//   E2E_WALLET_FILE=~/.config/…/e2e-test-wallet.json node scripts/e2e-api-devnet.mjs
//
// E2E_PHONE_TICKETS=put|remove skips the test and only puts (or removes) three cheap TEST tickets for a try on a phone.
import { Buffer } from 'node:buffer'
import { createHmac } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'

import {
  createKeyPairFromBytes,
  createKeyPairFromPrivateKeyBytes,
  getAddressFromPublicKey,
  getBase64Decoder,
  getBase64Encoder,
  getTransactionDecoder,
  getTransactionEncoder,
  partiallySignTransaction,
  signBytes,
} from '@solana/kit'

const API = (process.env.E2E_API_BASE || 'https://sides-preview.vercel.app/api').replace(/\/$/, '')
const DOMAIN = process.env.E2E_SIWS_DOMAIN || 'sides-preview.vercel.app' // the app's APP_DOMAIN
const TAG = 'TEST e2e'
const results = []
let token = null

function log(step, ok, detail) {
  results.push({ step, ok, detail })
  console.log(`${ok === true ? 'PASS' : ok === false ? 'FAIL' : 'INFO'}  ${step}${detail ? ` · ${detail}` : ''}`)
}

async function call(path, { method = 'GET', body, auth = false, as = token } = {}) {
  const headers = { accept: 'application/json' }
  if (body !== undefined) headers['content-type'] = 'application/json'
  if (auth && as) headers.authorization = `Bearer ${as}`
  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  let data = null
  try {
    data = await res.json()
  } catch {
    // non-JSON
  }
  if (!res.ok || !data || data.ok === false) {
    const code = typeof data?.error === 'string' ? data.error : `http_${res.status}`
    const e = new Error(`${res.status} ${code}${data?.reason ? ` (${data.reason})` : ''}`)
    e.status = res.status
    e.code = code
    e.body = data
    throw e
  }
  return data
}

async function step(name, fn) {
  try {
    const detail = await fn()
    log(name, true, detail)
    return true
  } catch (e) {
    log(name, false, e.message)
    return false
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function loadSecret() {
  const raw =
    process.env.E2E_WALLET || (process.env.E2E_WALLET_FILE && readFileSync(process.env.E2E_WALLET_FILE, 'utf8'))
  if (!raw) return null
  const arr = JSON.parse(raw)
  if (!Array.isArray(arr) || arr.length !== 64) throw new Error('E2E wallet must be a JSON array of 64 bytes')
  return new Uint8Array(arr)
}

// Same text a wallet builds from the MWA signIn payload (wallet-standard createSignInMessage, no uri).
function siwsText(f, address) {
  return (
    `${f.domain} wants you to sign in with your Solana account:\n${address}\n\n${f.statement}\n\n` +
    `Version: ${f.version}\nChain ID: ${f.chainId}\nNonce: ${f.nonce}\nIssued At: ${f.issuedAt}\nExpiration Time: ${f.expirationTime}`
  )
}

const b64 = (bytes) => Buffer.from(bytes).toString('base64')

// Challenge with the app's domain → wallet signIn output (signedMessage/signature base64) → dw1 token.
async function signIn(keys, address) {
  const ch = await call('/me', { method: 'POST', body: { action: 'wallet_challenge', domain: DOMAIN } })
  if (ch.fields.domain !== DOMAIN) throw new Error(`challenge domain ${ch.fields.domain}`)
  const chainId = ch.fields.chainId.includes(':') ? ch.fields.chainId : `solana:${ch.fields.chainId}`
  const msg = new TextEncoder().encode(siwsText({ ...ch.fields, chainId }, address))
  const sig = await signBytes(keys.privateKey, msg)
  return call('/me', {
    method: 'POST',
    body: { action: 'wallet_login', signedMessage: b64(msg), signature: b64(sig), publicKey: address },
  })
}

const SELLER_NOTE = `${TAG} api: automatic listing, please ignore`

// The TEST seller of e2e-payments: a devnet key derived from the test wallet, so there is no second secret.
async function sellerSession(secret) {
  const seed = createHmac('sha256', secret.slice(0, 32)).update('dentro-e2e-seller').digest()
  const keys = await createKeyPairFromPrivateKeyBytes(new Uint8Array(seed))
  const { token: as } = await signIn(keys, await getAddressFromPublicKey(keys.publicKey))
  const { profile } = await call('/me', { auth: true, as })
  if (!String(profile?.display_name || '').startsWith('TEST')) {
    await call('/me', { method: 'PATCH', auth: true, as, body: { display_name: `${TAG} seller` } })
  }
  return as
}

// Tickets for a person testing the app on a phone (E2E_PHONE_TICKETS=put). The note must not start with «TEST»: the
// clean-up of e2e-payments removes every listing of this seller that does.
const PHONE_NOTE = 'Phone TEST ticket, devnet only: put on sale to try the app'

// Only the listings with that note: the seller's other TEST listings belong to e2e-payments.
async function removeSellerListings(as, note = SELLER_NOTE) {
  const { listings } = await call('/listings?mine=1', { auth: true, as })
  const left = listings.filter((l) => l.status === 'active' && l.note === note)
  for (const l of left) await call(`/listings?id=${encodeURIComponent(l.id)}`, { method: 'DELETE', auth: true, as })
  return left.length
}

/** A side event QR ticket (its QR must show in My tickets). `currency` null = USDC. Returns the listing id. */
async function listQr(as, { price, currency = null, note }) {
  const post = (path, body) => call(path, { method: 'POST', auth: true, as, body })
  const side = { event_id: 'token27', side_id: 't1' }
  const s = await post('/listings?sample_qr=1', side)
  const { listing } = await post('/listings', {
    ...side,
    client_id: `e2e-qr-${currency ?? 'usdc'}-${Date.now()}`,
    kind: 'qr',
    price,
    currency,
    note,
    qr: s.qr,
    qr_text: s.text,
  })
  return listing.id
}

/** An event ticket already held by Dentro. Returns the listing id. */
async function listHeldTicket(as, { price, note }) {
  const post = (path, body) => call(path, { method: 'POST', auth: true, as, body })
  const { listing } = await post('/listings', {
    client_id: `e2e-held-${Date.now()}`,
    event_id: 'dasnyc27',
    kind: 'transfer',
    tier: 'General Admission',
    flow: 'platform',
    platform: 'luma',
    return_email: 'test-e2e-luma@example.com',
    price,
    currency: null,
    note,
  })
  await post('/listings?custody_sim=1', { id: listing.id, scenario: 'valid' })
  return listing.id
}

/** The market once the listings `ids` are on it (it can take a moment to catch up). Throws if one never shows. */
async function waitOnMarket(ids) {
  for (let i = 0; ; i++) {
    const market = (await call('/listings')).listings
    const found = ids.map((id) => market.find((l) => l.id === id))
    if (found.every((l) => l && (l.kind === 'qr' || l.custody === 'held'))) return found
    if (i >= 14) {
      const state = found.map((l) => (l ? `${l.kind} ${l.custody}` : 'missing')).join(', ')
      throw new Error(`not ready on the market: ${state}`)
    }
    await sleep(3000)
  }
}

// By hand (Run workflow › phone_tickets), instead of the test: cheap tickets so a person can pay, offer and report on a
// real phone with the 100 test USDC of the faucet. They stay on sale until «remove», or the next «put».
async function phoneTickets(secret, mode) {
  if (!['put', 'remove'].includes(mode)) throw new Error(`E2E_PHONE_TICKETS must be put or remove, not ${mode}`)
  await step(`phone tickets: ${mode}`, async () => {
    const { network } = await call('/health')
    if (network !== 'devnet') throw new Error(`network is ${network}: refusing`)
    const as = await sellerSession(secret)
    const removed = await removeSellerListings(as, PHONE_NOTE)
    if (mode === 'remove') return `${removed} removed`
    const note = PHONE_NOTE
    const ids = [
      await listQr(as, { price: 4, note }),
      await listQr(as, { price: 5, currency: 'EUR', note }),
      await listHeldTicket(as, { price: 10, note }),
    ]
    const onSale = await waitOnMarket(ids)
    return `${removed} old removed · on sale: ${onSale.map((l) => `${l.event_id} ${l.kind} ${l.price_usdc} USDC`).join(' · ')}`
  })
}

async function main() {
  const secret = loadSecret()
  if (!secret) {
    console.log('::notice title=e2e-api skipped::No E2E_WALLET / E2E_WALLET_FILE (one dedicated devnet test wallet)')
    return
  }
  if (process.env.E2E_PHONE_TICKETS) return phoneTickets(secret, process.env.E2E_PHONE_TICKETS)
  const keys = await createKeyPairFromBytes(secret)
  const address = await getAddressFromPublicKey(keys.publicKey)

  // Same as signServerTransaction: decode base64 wire tx, add our signature, keep the server's, re-encode.
  async function signServer(base64Tx, signWith) {
    if (signWith !== address) throw new Error(`sign_with ${signWith} is not the test wallet`)
    const tx = getTransactionDecoder().decode(getBase64Encoder().encode(base64Tx))
    const signed = await partiallySignTransaction([keys], tx)
    return getBase64Decoder().decode(getTransactionEncoder().encode(signed))
  }
  async function waitOrder(id) {
    for (let i = 0; i < 20; i++) {
      const { order } = await call(`/orders?id=${encodeURIComponent(id)}`, { auth: true })
      if (!order.confirming) return order
      await sleep(3000)
    }
    throw new Error('still confirming after 60 s')
  }

  // 0. Public screens (Market, rates with CoinGecko).
  let health
  await step('health (devnet only)', async () => {
    health = await call('/health')
    if (health.network !== 'devnet') throw new Error(`network is ${health.network}: refusing`)
    return `network ${health.network}, escrow ${health.escrow ?? '?'}`
  })
  if (health?.network !== 'devnet') return
  await step('rates (CoinGecko)', async () => {
    const r = await call('/pay?rates=1')
    return `1 USDC = ${r.usdc.eur} EUR · plan ${r.plan}`
  })
  let listings = []
  await step('market listings', async () => {
    listings = (await call('/listings')).listings
    return `${listings.length} active`
  })

  // 1. Sign in with the test wallet.
  const signedIn = await step('sign in (SIWS via MWA signIn shape)', async () => {
    const s = await signIn(keys, address)
    token = s.token
    return `${address.slice(0, 4)}…${address.slice(-4)} · token ${s.token.slice(0, 4)}… until ${s.expires_at.slice(0, 10)}`
  })
  if (!signedIn) return

  // E2E_CLEANUP=1 (after the in-app E2E, workflow e2e-app): take down the TEST listings the app run put on sale.
  if (process.env.E2E_CLEANUP === '1') {
    await step('cleanup TEST listings', async () => {
      const { listings: my } = await call('/listings?mine=1', { auth: true })
      const mineTest = my.filter((l) => l.status === 'active' && String(l.note || '').startsWith('TEST'))
      for (const l of mineTest) await call(`/listings?id=${encodeURIComponent(l.id)}`, { method: 'DELETE', auth: true })
      return `${mineTest.length} removed`
    })
    return
  }

  let me
  await step('profile (GET /me)', async () => {
    me = await call('/me', { auth: true })
    return `id ${me.profile?.id?.slice(0, 8)} · name ${me.profile?.display_name ?? '-'}`
  })
  if (!String(me?.profile?.display_name || '').startsWith('TEST')) {
    await step('label profile TEST (PATCH /me)', async () => {
      const r = await call('/me', { method: 'PATCH', auth: true, body: { display_name: `${TAG} wallet` } })
      return r.profile?.display_name || 'ok'
    })
  }

  // 2. Faucet (test USDC) — same as Wallet › Get test USDC.
  let wallet
  await step('wallet balance', async () => {
    wallet = await call('/wallet', { auth: true })
    return `${wallet.usdc} test USDC · ${wallet.sol} SOL`
  })
  await step('faucet (+100 test USDC)', async () => {
    // 3 a day per wallet, shared with the in-app E2E: only when the balance runs low.
    if (wallet && wallet.usdc >= 40) return `skipped: balance ${wallet.usdc} is enough`
    try {
      const f = await call('/wallet', { method: 'POST', auth: true, body: { action: 'faucet' } })
      for (let i = 0; i < 10 && f.confirming; i++) {
        await sleep(3000)
        wallet = await call('/wallet', { auth: true })
        if (wallet.usdc >= f.usdc) break
      }
      return `usdc ${f.usdc} · ${f.url}`
    } catch (e) {
      if (e.code === 'enough_test_funds' || e.status === 429) return `skipped: ${e.message}`
      throw e
    }
  })
  wallet = await call('/wallet', { auth: true })

  // 3. The TEST seller lists the two tickets of this run; the buyer finds them on the market like anyone else.
  let seller = null
  let toBuy, toOffer
  await step('TEST seller lists two tickets', async () => {
    seller = await sellerSession(secret)
    const old = await removeSellerListings(seller)
    const note = SELLER_NOTE
    const ids = [await listQr(seller, { price: 4, note }), await listHeldTicket(seller, { price: 10, note })]
    ;[toBuy, toOffer] = await waitOnMarket(ids)
    return `QR ${toBuy.price_usdc} USDC · event ticket ${toOffer.price_usdc} USDC (held)${old ? ` · ${old} old removed` : ''}`
  })

  // Buy one of them into the escrow (Listing › Pay).
  let bought = null
  await step('buy into escrow (POST /orders → sign → submit)', async () => {
    const l = toBuy
    if (!l) throw new Error('no TEST listing to buy')
    const email = l.custody_flow === 'platform' ? 'test-e2e@example.com' : undefined
    const created = await call('/orders', {
      method: 'POST',
      auth: true,
      body: { listing_id: l.id, ticket_email: email },
    })
    const signed = await signServer(created.tx, created.sign_with)
    let r = await call('/orders?action=submit', {
      method: 'POST',
      auth: true,
      body: { id: created.order.id, tx: signed },
    })
    if (r.state === 'confirming') r = await waitOrder(created.order.id)
    bought = { id: created.order.id, listing: l.id }
    return `${l.event_id}/${l.side_id || l.tier} ${l.price_usdc} USDC (+fees ${created.order.total}) → ${r.state}${r.url ? ` · ${r.url}` : ''}`
  })

  // 4. My tickets: list + the order with its QR (shown offline in the app).
  await step('my tickets (GET /orders + order QR)', async () => {
    const { orders } = await call('/orders', { auth: true })
    if (!bought) return `${orders.length} orders (nothing bought this run)`
    const { order } = await call(`/orders?id=${encodeURIComponent(bought.id)}&qr=1`, { auth: true })
    if (!order.qr) throw new Error(`paid QR ticket without its QR (order ${order.state})`)
    return `${orders.length} orders · this one ${order.state} · QR ${order.qr.slice(0, 22)}… (${order.qr.length} chars)`
  })

  // 5. Offer on another listing (money locked in escrow) → inbox shows it → withdraw (Listing › Make an offer).
  await step('make an offer + withdraw', async () => {
    const l = toOffer
    if (!l) throw new Error('no TEST listing to offer on')
    const amount = Math.max(1, Math.ceil(l.price_usdc * 0.6 * 100) / 100)
    const email = l.custody_flow === 'platform' ? 'test-e2e@example.com' : undefined
    const made = await call('/listings?offer=1', {
      method: 'POST',
      auth: true,
      body: { id: l.id, amount, ticket_email: email },
    })
    const signed = await signServer(made.tx, made.sign_with)
    let r = await call('/orders?action=submit', { method: 'POST', auth: true, body: { id: made.order.id, tx: signed } })
    if (r.state === 'confirming') r = await waitOrder(made.order.id)
    let offerId = null
    for (let i = 0; i < 10 && !offerId; i++) {
      const inbox = await call('/me?inbox=1', { auth: true })
      offerId = inbox.my_offers?.find((o) => o.listing === l.id)?.id
      if (!offerId) await sleep(3000)
    }
    if (!offerId) throw new Error(`offer ${amount} locked (${r.state}) but not in my_offers`)
    const w = await call('/listings?offer=withdraw', { method: 'POST', auth: true, body: { offer_id: offerId } })
    return `${amount} on ${l.price_usdc} USDC listing → locked (${r.state}) → ${w.offer.status}`
  })

  // 6. Sell: sample QR (test app) → dry-run check → publish → remove (cleanup).
  await step('sell with sample QR (+ remove)', async () => {
    // a side event on the market, else one of the catalogue (the run may have just bought the only QR on sale)
    const ev = listings.find((l) => l.kind === 'qr' && l.side_id) ||
      listings.find((l) => l.side_id) || { event_id: 'token27', side_id: 't1' }
    const s = await call('/listings?sample_qr=1', {
      method: 'POST',
      auth: true,
      body: { event_id: ev.event_id, side_id: ev.side_id },
    })
    const chk = await call('/listings?check=1', {
      method: 'POST',
      auth: true,
      body: { event_id: ev.event_id, side_id: ev.side_id, qr: s.qr, qr_text: s.text },
    })
    const created = await call('/listings', {
      method: 'POST',
      auth: true,
      body: {
        client_id: `e2e-${Date.now()}`,
        event_id: ev.event_id,
        kind: 'qr',
        side_id: ev.side_id,
        price: 5,
        currency: 'USD',
        note: `${TAG}: automatic test listing, removed right away`,
        qr: s.qr,
        qr_text: s.text,
      },
    })
    const id = created.listing.id
    const { listings: my } = await call('/listings?mine=1', { auth: true })
    const seen = my.some((x) => x.id === id)
    await call(`/listings?id=${encodeURIComponent(id)}`, { method: 'DELETE', auth: true })
    return `check ${chk.verdict} · listed ${created.listing.status}${created.review ? ' (review)' : ''} · in mine ${seen} · removed`
  })

  // 6b. Sell a ticket of a main event (R #12, 14-dic): same calls as the Sell form for an "Event ticket" row. luma_info →
  // listing kind "transfer" with the Luma return email → sample Luma transfer (test app) → remove (cleanup).
  await step('sell a main-event ticket (+ sample transfer, remove)', async () => {
    const eventId = 'dasnyc27'
    const info = await call(`/listings?luma_info=1&event=${eventId}&kind=transfer`)
    const platform = info.luma_only === true && info.flow === 'platform'
    const created = await call('/listings', {
      method: 'POST',
      auth: true,
      body: {
        client_id: `e2e-t-${Date.now()}`,
        event_id: eventId,
        kind: 'transfer',
        tier: 'General Admission',
        ...(platform ? { flow: 'platform', platform: 'luma', return_email: 'test-e2e-luma@example.com' } : {}),
        price: 5,
        currency: 'USD',
        note: `${TAG}: automatic test listing, removed right away`,
      },
    })
    const id = created.listing.id
    let sim = 'no custody address'
    if (created.listing.custody_email) {
      const r = await call('/listings?custody_sim=1', { method: 'POST', auth: true, body: { id, scenario: 'valid' } })
      sim = `sample transfer ${r.verdict || r.custody || 'sent'}`
    }
    const { listings: my } = await call('/listings?mine=1', { auth: true })
    const mine = my.find((x) => x.id === id)
    await call(`/listings?id=${encodeURIComponent(id)}`, { method: 'DELETE', auth: true })
    return `flow ${info.flow || 'none'} · listed ${created.listing.status}/${created.listing.custody} · ${sim} · custody now ${mine?.custody} · removed`
  })

  // 7. Profile › link email + Luma (sides-app#585; older API answers without `linked` and the app keeps it on the phone).
  await step('profile link email + Luma', async () => {
    const r = await call('/me', {
      method: 'POST',
      auth: true,
      body: { action: 'link', email: 'test-e2e@example.com', luma_email: 'test-e2e-luma@example.com' },
    })
    return r.linked ? `server-side: ${JSON.stringify(r.linked)}` : 'API has no server-side link yet (kept on phone)'
  })

  // 7b. Event chat (dentro-seeker#30): read the public room the Event screen shows; an empty POST checks the signed-in
  // send path answers bad_body without writing a test message into a public room on every run.
  await step('event chat (GET ev:breakpoint27 + empty POST)', async () => {
    const r = await call('/chat?room=ev%3Abreakpoint27')
    if (!Array.isArray(r.messages)) throw new Error('no messages array')
    try {
      await call('/chat', { method: 'POST', auth: true, body: { room: 'ev:breakpoint27', body: '' } })
      throw new Error('empty message was accepted')
    } catch (e) {
      if (e.code !== 'bad_body') throw e
    }
    return `${r.messages.length} messages · empty send → bad_body`
  })

  // 7c. Daily points claim signed by the wallet (Redox 15-dic, sides-app#690), same calls as use-signed-claim.ts:
  // claim_challenge → wallet signs the text (MWA signMessages: base64 of message + signature) → claim_points.
  // #690 is live on sides-preview (15-dic): a plain /me answer here is a regression, not an old API.
  await step('points claim signed (claim_challenge → sign → claim_points)', async () => {
    const claim = (extra = {}) =>
      call('/me', { method: 'POST', auth: true, body: { action: 'claim_points', ...extra } })
    const challenge = () => call('/me', { method: 'POST', auth: true, body: { action: 'claim_challenge' } })
    const ch = await challenge()
    if (typeof ch.message !== 'string') throw new Error('claim_challenge without message (sides-app#690 missing)')
    if (!ch.message.includes(address)) throw new Error('challenge text without the wallet address')
    const signPayload = async (text) => {
      const bytes = new TextEncoder().encode(text)
      return b64(Buffer.concat([bytes, await signBytes(keys.privateKey, bytes)]))
    }
    let checks
    try {
      const r = await claim()
      if (!r.already) throw new Error('unsigned claim was accepted')
      checks = 'unsigned → already today'
    } catch (e) {
      if (e.code !== 'signature_required') throw e
      // Not claimed yet today: a signature of other text must fail too (and must not sign us out).
      try {
        await claim({ message: ch.message, signature: await signPayload(`${ch.message}x`) })
        throw new Error('wrong signature was accepted')
      } catch (e2) {
        if (e2.code !== 'bad_signature') throw e2
      }
      checks = 'unsigned → 400 signature_required · wrong sig → 401 bad_signature'
    }
    const ch2 = await challenge()
    const r = await claim({ message: ch2.message, signature: await signPayload(ch2.message) })
    if (!r.claimed && !r.already) throw new Error(`neither claimed nor already: ${JSON.stringify(r)}`)
    return `${checks} · signed → ${r.claimed ? `claimed +${r.points}` : 'already today'} · balance ${r.balance}`
  })

  // 7d. Chat paging (sides-app#690): the app asks for the last 50, then 50 older with before=<oldest id>.
  await step('chat paging (limit=50 + before page)', async () => {
    const room = 'ev%3Abreakpoint27'
    const r = await call(`/chat?room=${room}&limit=50`)
    if (typeof r.more !== 'boolean') throw new Error('no `more` field (sides-app#690 missing)')
    if (r.messages.length > 50) throw new Error(`${r.messages.length} messages for limit=50`)
    const two = await call(`/chat?room=${room}&limit=2`)
    if (two.messages.length > 2) throw new Error(`${two.messages.length} messages for limit=2`)
    if (!two.messages.length) return 'empty room'
    const oldest = two.messages[0].id
    const p = await call(`/chat?room=${room}&limit=50&before=${oldest}`)
    if (p.messages.some((m) => m.id >= oldest)) throw new Error('before= returned newer messages')
    if (two.more !== p.messages.length > 0) throw new Error(`more=${two.more} but ${p.messages.length} older`)
    return `latest ${r.messages.length} (more ${r.more}) · before ${oldest}: ${p.messages.length} older (more ${p.more})`
  })

  // 7e. The server blocks links (sides-app#690); nothing is written to the public room.
  await step('chat link refused (400 chat_link)', async () => {
    try {
      await call('/chat', {
        method: 'POST',
        auth: true,
        body: { room: 'ev:breakpoint27', body: `${TAG} free tickets at example dot com/x` },
      })
    } catch (e) {
      if (e.code === 'chat_link') return '400 chat_link'
      throw e
    }
    throw new Error('a link was posted')
  })

  // 8. Feedback (same body as the app's sheet, signed in).
  await step('feedback send', async () => {
    const r = await call('/feedback', {
      method: 'POST',
      auth: true,
      body: {
        text: `${TAG}: automatic signed-in test from CI, please ignore.`,
        kind: 'text',
        screen: 'e2e/api',
        device: { ua: 'dentro-seeker-e2e', w: 1080, h: 1920, dpr: 2.625, touch: true, lang: 'en', tz: 'UTC' },
        meta: { version: 'e2e', account: address, errors: [] },
        client_at: new Date().toISOString(),
      },
    })
    return `id ${r.id}`
  })

  // 9. Nothing of this run stays on the market.
  if (seller) {
    await step('TEST seller removes what is left', async () => `${await removeSellerListings(seller)} removed`)
  }

  wallet = await call('/wallet', { auth: true })
  log('end balance', null, `${wallet.usdc} test USDC`)
}

main()
  .catch((e) => log('crash', false, e.stack || e.message))
  .finally(() => {
    const failed = results.filter((r) => r.ok === false)
    const summary = {
      api: API,
      at: new Date().toISOString(),
      passed: results.filter((r) => r.ok).length,
      failed: failed.length,
      results,
    }
    if (process.env.E2E_REPORT) writeFileSync(process.env.E2E_REPORT, JSON.stringify(summary, null, 2))
    console.log(`\n${summary.passed} passed, ${summary.failed} failed`)
    process.exitCode = failed.length ? 1 : 0
  })
