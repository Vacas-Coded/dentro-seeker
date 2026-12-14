// Signed-in end-to-end test of the Seeker app's API calls, on the test app (sides-preview, Solana devnet only).
//
// Replays the exact request sequence of the app (src/api/client.ts, src/api/wallet-auth.ts and the features that call
// them) with a real devnet keypair standing in for the wallet: what MWA signIn / signTransactions would return is
// produced locally with the same byte layout (SIWS text from the challenge fields, partial signature merged next to the
// server's one, base64 wire transaction).
//
//   sign in (SIWS) → TEST display name → faucet → buy the cheapest listing into escrow → My tickets (order + QR)
//   → make an offer + withdraw it → sell (sample QR → listing → remove it) → profile link email/Luma → feedback.
//
// Wallet: ONE dedicated test wallet, never in the repo. E2E_WALLET = JSON array of the 64 secret-key bytes (CI secret)
// or E2E_WALLET_FILE = path to such a file. Missing → the script exits 0 with a notice (forks, PRs without secrets).
// Refuses anything that is not devnet. Output: one line per step + a JSON summary (E2E_REPORT=path to save it).
//
//   E2E_WALLET_FILE=~/.config/…/e2e-test-wallet.json node scripts/e2e-api-devnet.mjs
import { Buffer } from 'node:buffer'
import { readFileSync, writeFileSync } from 'node:fs'

import {
  createKeyPairFromBytes,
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

async function call(path, { method = 'GET', body, auth = false } = {}) {
  const headers = { accept: 'application/json' }
  if (body !== undefined) headers['content-type'] = 'application/json'
  if (auth && token) headers.authorization = `Bearer ${token}`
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

async function main() {
  const secret = loadSecret()
  if (!secret) {
    console.log('::notice title=e2e-api skipped::No E2E_WALLET / E2E_WALLET_FILE (one dedicated devnet test wallet)')
    return
  }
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

  // 1. Sign in: challenge with the app's domain → wallet signIn output (signedMessage/signature base64) → dw1 token.
  const signedIn = await step('sign in (SIWS via MWA signIn shape)', async () => {
    const ch = await call('/me', { method: 'POST', body: { action: 'wallet_challenge', domain: DOMAIN } })
    if (ch.fields.domain !== DOMAIN) throw new Error(`challenge domain ${ch.fields.domain}`)
    const chainId = ch.fields.chainId.includes(':') ? ch.fields.chainId : `solana:${ch.fields.chainId}`
    const msg = new TextEncoder().encode(siwsText({ ...ch.fields, chainId }, address))
    const sig = await signBytes(keys.privateKey, msg)
    const s = await call('/me', {
      method: 'POST',
      body: { action: 'wallet_login', signedMessage: b64(msg), signature: b64(sig), publicKey: address },
    })
    token = s.token
    return `${address.slice(0, 4)}…${address.slice(-4)} · token ${s.token.slice(0, 4)}… until ${s.expires_at.slice(0, 10)}`
  })
  if (!signedIn) return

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

  // 3. Buy the cheapest listing that is not ours into the escrow (Listing › Pay).
  const mine = (l) => l.seller?.id && l.seller.id === me?.profile?.id
  const buyable = listings
    // a ticket (kind "transfer") can only be paid once Dentro holds it (custody "held"); "send"/"review" → ticket_not_in_custody
    .filter((l) => !mine(l) && l.status === 'active' && (l.kind === 'qr' || l.custody === 'held'))
    .filter((l) => +l.price_usdc + 1 < wallet.usdc)
    .sort((a, b) => a.price_usdc - b.price_usdc)
  let bought = null
  await step('buy into escrow (POST /orders → sign → submit)', async () => {
    const l = buyable[0]
    if (!l) throw new Error(`no affordable listing (${wallet.usdc} USDC)`)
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
    const qr = order.qr ? `QR ${order.qr.slice(0, 22)}… (${order.qr.length} chars)` : 'no QR yet'
    return `${orders.length} orders · this one ${order.state} · ${qr}`
  })

  // 5. Offer on another listing (money locked in escrow) → inbox shows it → withdraw (Listing › Make an offer).
  await step('make an offer + withdraw', async () => {
    wallet = await call('/wallet', { auth: true })
    const l = buyable.find((x) => x.id !== bought?.listing && x.price_usdc / 2 + 1 < wallet.usdc && x.price_usdc >= 3)
    if (!l) throw new Error('no listing to offer on')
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
