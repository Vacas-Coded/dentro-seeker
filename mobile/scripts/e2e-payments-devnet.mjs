// Devnet side of the payments run on the emulator (scripts/e2e-payments.sh, workflow e2e-payments). Test app only.
//
//   seed             a second TEST wallet (the seller) puts four «TEST» listings on sale, so the run never takes a ticket from
//                    the shared test market. Writes their ids to E2E_STATE. The seller also writes to the buyer (1:1 chat)
//   reprice <n> <$>  the seller changes the price of listing <n> while the app has the old one on screen
//   verify <logcat>  the transactions the app signed (ids printed by src/e2e/wallet-e2e.ts), read back from the network, go
//                    through the app's own guard with the prices of this run, and the orders must be in the right state;
//                    the chat message written in the app must have reached the seller
//   cleanup          removes what is left: TEST listings, offers, and the open report (the buyer withdraws it)
//
// Buyer = the TEST wallet of e2e-app-api (E2E_WALLET, repo secret). Seller = a key derived from it, so there is no second
// secret. Neither key is ever printed. Refuses anything that is not devnet.
import { Buffer } from 'node:buffer'
import { createHash, createHmac } from 'node:crypto'
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'

import {
  createKeyPairFromBytes,
  createKeyPairFromPrivateKeyBytes,
  getAddressFromPublicKey,
  getBase58Encoder,
  getBase64Decoder,
  getBase64Encoder,
  getCompiledTransactionMessageDecoder,
  getTransactionDecoder,
  getTransactionEncoder,
  partiallySignTransaction,
  signBytes,
} from '@solana/kit'

import { FIAT_SLACK } from '../src/features/catalog/live-price.ts'
import { assertServerTx } from '../src/features/wallet/util/tx-guard.ts'

const API = 'https://sides-preview.vercel.app/api'
const DOMAIN = 'sides-preview.vercel.app'
const RPC = 'https://api.devnet.solana.com'
const STATE = process.env.E2E_STATE || '/tmp/e2e-payments.json'
const NOTE = 'TEST e2e payments: automatic listing, please ignore'
const EVENT = { event_id: 'token27', side_id: 't1' }
// What the run does with each listing. `price` is in `currency` (null = USDC, like most of the test market).
const PLAN = {
  buyUsdc: { price: 4, currency: null },
  buyEur: { price: 5, currency: 'EUR' },
  offer: { price: 10, currency: null },
  reprice: { price: 6, currency: null },
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const b64 = (bytes) => Buffer.from(bytes).toString('base64')
const usdc = (units) => Number(units) / 1e6

async function call(token, path, { method = 'GET', body } = {}) {
  for (let i = 0; ; i++) {
    const res = await fetch(`${API}${path}`, {
      method,
      headers: {
        accept: 'application/json',
        ...(body ? { 'content-type': 'application/json' } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    })
    const data = await res.json().catch(() => null)
    if (res.ok && data && data.ok !== false) return data
    if (method === 'GET' && res.status >= 500 && i < 3) {
      await sleep(3000)
      continue
    }
    throw Object.assign(new Error(`${method} ${path.split('?')[0]}: ${res.status} ${data?.error ?? ''}`), {
      code: data?.error,
    })
  }
}

async function rpc(method, params) {
  for (let i = 0; ; i++) {
    const res = await fetch(RPC, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    }).catch(() => null)
    const data = await res?.json().catch(() => null)
    if (data && !data.error) return data.result
    if (i >= 6) throw new Error(`devnet RPC ${method}: ${data?.error?.message ?? res?.status ?? 'no answer'}`)
    await sleep(3000 * (i + 1))
  }
}

async function wallets() {
  const raw = process.env.E2E_WALLET
  if (!raw) throw new Error('no E2E_WALLET')
  const secret = Uint8Array.from(JSON.parse(raw))
  if (secret.length !== 64) throw new Error('E2E_WALLET must be 64 bytes')
  const seed = createHmac('sha256', secret.slice(0, 32)).update('dentro-e2e-seller').digest()
  const buyer = await createKeyPairFromBytes(secret)
  const seller = await createKeyPairFromPrivateKeyBytes(new Uint8Array(seed))
  return {
    buyer: { keys: buyer, address: await getAddressFromPublicKey(buyer.publicKey), name: 'TEST e2e wallet' },
    seller: { keys: seller, address: await getAddressFromPublicKey(seller.publicKey), name: 'TEST e2e seller' },
  }
}

/** Same sign-in as the app (SIWS). Names the profile TEST the first time. */
async function signIn({ keys, address, name }) {
  const { fields: f } = await call(null, '/me', {
    method: 'POST',
    body: { action: 'wallet_challenge', domain: DOMAIN },
  })
  const chain = f.chainId.includes(':') ? f.chainId : `solana:${f.chainId}`
  const msg = new TextEncoder().encode(
    `${f.domain} wants you to sign in with your Solana account:\n${address}\n\n${f.statement}\n\n` +
      `Version: ${f.version}\nChain ID: ${chain}\nNonce: ${f.nonce}\nIssued At: ${f.issuedAt}\nExpiration Time: ${f.expirationTime}`,
  )
  const { token } = await call(null, '/me', {
    method: 'POST',
    body: {
      action: 'wallet_login',
      signedMessage: b64(msg),
      signature: b64(await signBytes(keys.privateKey, msg)),
      publicKey: address,
    },
  })
  const me = await call(token, '/me')
  if (!String(me.profile?.display_name || '').startsWith('TEST')) {
    await call(token, '/me', { method: 'PATCH', body: { display_name: name } })
  }
  return token
}

/** The 1:1 room of the two TEST wallets, seen by the seller. */
async function dmWithBuyer(sellerToken, buyer) {
  const { profile } = await call(await signIn(buyer), '/me')
  return (await call(sellerToken, `/chat?dm=${profile.id}`)).room
}

async function seed() {
  const { buyer, seller } = await wallets()
  const token = await signIn(seller)
  await removeListings(token)
  const ids = {}
  for (const [key, { price, currency }] of Object.entries(PLAN)) {
    const s = await call(token, '/listings?sample_qr=1', { method: 'POST', body: EVENT })
    const { listing } = await call(token, '/listings', {
      method: 'POST',
      body: {
        ...EVENT,
        client_id: `e2epay-${key}-${Date.now()}`,
        kind: 'qr',
        price,
        currency,
        note: NOTE,
        qr: s.qr,
        qr_text: s.text,
      },
    })
    if (listing.status !== 'active') throw new Error(`${key}: listing is ${listing.status}`)
    ids[key] = { id: listing.id, usdc: listing.price_usdc }
    console.log(`listed ${key}: ${price} ${currency ?? 'USDC'} → ${listing.price_usdc} USDC · ${listing.id}`)
  }
  // New texts each run: the server refuses a repeat within 10 minutes, and old messages stay in the room.
  const run = Date.now() % 1e8
  const chat = { hello: `TEST e2e hello ${run}`, reply: `TEST e2e reply ${run}` }
  writeFileSync(STATE, JSON.stringify({ at: new Date().toISOString(), seller: seller.address, ids, chat }))
  await call(token, '/chat', { method: 'POST', body: { room: await dmWithBuyer(token, buyer), body: chat.hello } })
  console.log(`the seller wrote «${chat.hello}»`)
}

async function reprice(key, price) {
  const token = await signIn((await wallets()).seller)
  const { id } = JSON.parse(readFileSync(STATE, 'utf8')).ids[key]
  await call(token, `/listings?id=${id}`, { method: 'PATCH', body: { price: Number(price) } })
  console.log(`repriced ${key} to ${price}`)
}

async function removeListings(token) {
  const { listings } = await call(token, '/listings?mine=1')
  let n = 0
  for (const l of listings.filter((x) => x.status === 'active' && String(x.note || '').startsWith('TEST'))) {
    await call(token, `/listings?id=${l.id}`, { method: 'DELETE' })
    n++
  }
  console.log(`${n} TEST listings removed`)
}

const disc = (name) => createHash('sha256').update(`global:${name}`).digest('hex').slice(0, 16)
const NAMES = Object.fromEntries(
  ['create_order', 'create_offer', 'open_dispute', 'cancel_offer', 'resolve_dispute', 'lock_bond'].map((n) => [
    disc(n),
    n,
  ]),
)

/** A confirmed transaction from the public devnet RPC: did it succeed, its Dentro instruction, accounts and message. */
async function onChain(sig) {
  let tx = null
  for (let i = 0; i < 15 && !tx; i++) {
    tx = await rpc('getTransaction', [
      sig,
      { encoding: 'base64', commitment: 'confirmed', maxSupportedTransactionVersion: 0 },
    ])
    if (!tx) await sleep(3000)
  }
  if (!tx) return null
  const { messageBytes } = getTransactionDecoder().decode(getBase64Encoder().encode(tx.transaction[0]))
  const m = getCompiledTransactionMessageDecoder().decode(messageBytes)
  for (const ix of m.instructions) {
    const name =
      NAMES[
        Buffer.from(ix.data ?? [])
          .subarray(0, 8)
          .toString('hex')
      ]
    if (!name) continue
    const data = Buffer.from(ix.data)
    const price = name === 'create_order' || name === 'create_offer' ? usdc(data.readBigUInt64LE(48)) : null
    return {
      ok: tx.meta?.err === null,
      slot: tx.slot,
      name,
      price,
      accounts: (ix.accountIndices ?? []).map((i) => m.staticAccounts[i]),
      message: new Uint8Array(messageBytes),
    }
  }
  return { ok: tx.meta?.err === null, slot: tx.slot, name: 'other', price: null, accounts: [], message: null }
}

const url = (sig) => `https://explorer.solana.com/tx/${sig}?cluster=devnet`

async function verify(logcat) {
  const { ids, chat } = JSON.parse(readFileSync(STATE, 'utf8'))
  const { buyer, seller } = await wallets()
  const token = await signIn(buyer)
  let failed = 0
  const say = (ok, text) => {
    if (!ok) failed++
    const line = `${ok ? 'PASS' : 'FAIL'}  ${text}`
    console.log(line)
    if (process.env.E2E_RESULT) appendFileSync(process.env.E2E_RESULT, `${line}\n`)
  }

  const signed = [
    ...new Set([...readFileSync(logcat, 'utf8').matchAll(/DENTRO-E2E-WALLET signed (\S+)/g)].map((m) => m[1])),
  ].filter((s) => {
    try {
      return getBase58Encoder().encode(s).length === 64
    } catch {
      return false
    }
  })
  const txs = []
  for (const sig of signed) txs.push({ sig, ...(await onChain(sig)) })
  for (const t of txs) if (!t.name) say(false, `signed by the app but not on devnet: ${t.sig}`)
  const { orders } = await call(token, '/orders')
  const orderOf = (key) => orders.find((o) => o.listing?.id === ids[key].id)
  const guard = (t, intent) => {
    try {
      assertServerTx(t.message, buyer.address, 'devnet', { networkFee: 0.05, ...intent })
      return 'guard ok'
    } catch (e) {
      return e.message
    }
  }

  for (const key of ['buyUsdc', 'buyEur']) {
    const o = orderOf(key)
    const t = txs.find((x) => x.name === 'create_order' && o && x.accounts.includes(o.escrow_order))
    if (!o || !t) {
      say(false, `chain ${key}: ${o ? `order ${o.state}, no create_order signed by the app` : 'no paid order'}`)
      continue
    }
    const g = guard(t, { kind: 'buy', price: ids[key].usdc, slack: PLAN[key].currency ? FIAT_SLACK : 0 })
    say(
      t.ok && g === 'guard ok' && t.price === o.price && ['paid', 'issue', 'dispute'].includes(o.state),
      `chain ${key}: create_order ${t.price} USDC (listed ${ids[key].usdc}) · slot ${t.slot} · ${g} · order ${o.state} · ${url(t.sig)}`,
    )
  }

  const bought = orderOf('buyUsdc')
  const d = txs.find((x) => x.name === 'open_dispute' && bought && x.accounts.includes(bought.escrow_order))
  say(
    !!d?.ok && guard(d, { kind: 'complaint' }) === 'guard ok' && bought.state === 'dispute',
    `chain report: ${d ? `open_dispute · slot ${d.slot} · ${url(d.sig)}` : 'no open_dispute signed by the app'} · order ${bought?.state} · reason «${bought?.dispute_reason ?? '-'}»`,
  )

  const f = txs.find((x) => x.name === 'create_offer')
  if (f) {
    const g = guard(f, { kind: 'offer', price: 6 })
    say(f.ok && g === 'guard ok', `chain offer: create_offer ${f.price} USDC · slot ${f.slot} · ${g} · ${url(f.sig)}`)
    // The refund is signed by the server: look for it in the history of that offer's own account.
    const account = f.accounts[5]
    let back = null
    for (let i = 0; i < 10 && !back; i++) {
      for (const s of await rpc('getSignaturesForAddress', [account, { limit: 10, commitment: 'confirmed' }])) {
        if (s.signature === f.sig) continue
        const t = await onChain(s.signature)
        if (t?.name === 'cancel_offer' && t.ok) back = { sig: s.signature, slot: t.slot }
      }
      if (!back) await sleep(4000)
    }
    const { my_offers: left } = await call(token, '/me?inbox=1')
    const pending = left?.some((o) => o.listing === ids.offer.id)
    say(
      !!back && !pending,
      `chain withdraw: ${back ? `cancel_offer · slot ${back.slot} · ${url(back.sig)}` : 'no refund yet'} · still pending: ${!!pending}`,
    )
  } else say(false, 'chain offer: no create_offer signed by the app')

  const extra = orderOf('reprice')
  say(!extra, `chain reprice: ${extra ? `an order exists (${extra.state})` : 'no order, nothing charged'}`)
  const expected = new Set(['create_order', 'create_offer', 'open_dispute'])
  say(
    txs.length === 4 && txs.every((t) => expected.has(t.name)),
    `chain total: the app signed ${txs.length} payments (expected 4: ${txs.map((t) => t.name).join(', ')})`,
  )

  const sellerToken = await signIn(seller)
  const { messages } = await call(sellerToken, `/chat?room=${await dmWithBuyer(sellerToken, buyer)}`)
  say(
    messages.some((m) => !m.mine && m.body === chat.reply),
    `chat: the seller got «${chat.reply}», written in the app`,
  )
  process.exitCode = failed ? 1 : 0
}

async function cleanup() {
  const { buyer, seller } = await wallets()
  const errors = []
  const attempt = async (what, fn) => {
    try {
      console.log(`${what}: ${await fn()}`)
    } catch (e) {
      errors.push(what)
      console.log(`${what}: ${e.message}`)
    }
  }
  await attempt('listings', async () => {
    await removeListings(await signIn(seller))
    return 'done'
  })
  if (existsSync(STATE)) {
    const { ids } = JSON.parse(readFileSync(STATE, 'utf8'))
    const token = await signIn(buyer)
    await attempt('offers', async () => {
      const { my_offers: left } = await call(token, '/me?inbox=1')
      const mine = (left ?? []).filter((o) => o.listing === ids.offer.id)
      for (const o of mine) await call(token, '/listings?offer=withdraw', { method: 'POST', body: { offer_id: o.id } })
      return `${mine.length} withdrawn`
    })
    // «It works now»: the buyer withdraws the report, so no TEST case is left waiting for Dentro's arbiter.
    await attempt('report', async () => {
      const { orders } = await call(token, '/orders')
      const open = orders.filter(
        (o) => Object.values(ids).some((x) => x.id === o.listing?.id) && ['issue', 'dispute'].includes(o.state),
      )
      for (const o of open) {
        const p = await call(token, '/orders?action=prepare', { method: 'POST', body: { id: o.id, op: 'confirm' } })
        if (p.sign_with !== buyer.address) throw new Error('unexpected signer')
        const tx = getTransactionDecoder().decode(getBase64Encoder().encode(p.tx))
        const wire = getTransactionEncoder().encode(await partiallySignTransaction([buyer.keys], tx))
        await call(token, '/orders?action=submit', {
          method: 'POST',
          body: { id: o.id, tx: getBase64Decoder().decode(wire) },
        })
      }
      return `${open.length} withdrawn`
    })
  }
  process.exitCode = errors.length ? 1 : 0
}

const [cmd, ...args] = process.argv.slice(2)
const health = await call(null, '/health')
if (health.network !== 'devnet') throw new Error(`network is ${health.network}: refusing`)
const commands = { seed, reprice, verify, cleanup }
if (!commands[cmd])
  throw new Error('usage: e2e-payments-devnet.mjs seed | reprice <n> <price> | verify <logcat> | cleanup')
await commands[cmd](...args)
