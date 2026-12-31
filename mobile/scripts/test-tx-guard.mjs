// Offline test of the guard that reads a server transaction before the wallet opens (src/features/wallet/util/tx-guard.ts)
// and of the price it compares with (src/features/catalog/live-price.ts). `npm test` runs it.
//   node scripts/test-tx-guard.mjs                     messages built here (runs in CI)
//   SIDES_APP_DIR=../../sides-app node scripts/…       also the transactions built by the real server code (api/_chain.js)
import crypto from 'node:crypto'
import { createRequire } from 'node:module'
import path from 'node:path'

import { getBase58Decoder, getBase58Encoder, getTransactionDecoder } from '@solana/kit'

import { FIAT_SLACK, livePrice } from '../src/features/catalog/live-price.ts'
import { APPROVED_ESCROWS, assertServerTx, DISCRIMINATORS } from '../src/features/wallet/util/tx-guard.ts'

let pass = 0
let fail = 0
const ok = (cond, name) => {
  if (cond) pass++
  else {
    fail++
    console.log('FAIL ' + name)
  }
}
const verdict = (msg, account, network, intent) => {
  try {
    assertServerTx(msg, account, network, intent)
    return 'signs'
  } catch (e) {
    return e.message
  }
}

const disc = (n) => crypto.createHash('sha256').update(`global:${n}`).digest().subarray(0, 8)
for (const [n, h] of Object.entries(DISCRIMINATORS)) ok(disc(n).toString('hex') === h, `discriminator ${n}`)

const key = () => getBase58Decoder().decode(crypto.randomBytes(32))
const raw = (a) => Buffer.from(getBase58Encoder().encode(a))
const u64 = (n) => {
  const b = Buffer.alloc(8)
  b.writeBigUInt64LE(BigInt(n))
  return b
}

// Minimal legacy message. Signer/writable flags don't matter to the guard; the fee payer is the first account.
function message(payer, ixs, version = null) {
  const keys = [payer]
  const at = (k) => {
    if (!keys.includes(k)) keys.push(k)
    return keys.indexOf(k)
  }
  const body = ixs.map((ix) => {
    const acc = ix.accounts.map(at)
    return Buffer.concat([Buffer.from([at(ix.program), acc.length, ...acc, ix.data.length]), ix.data])
  })
  const parts = [
    Buffer.from([2, 0, 0, keys.length]),
    ...keys.map(raw),
    crypto.randomBytes(32),
    Buffer.from([ixs.length]),
    ...body,
  ]
  if (version === 0) return new Uint8Array(Buffer.concat([Buffer.from([0x80]), ...parts, Buffer.from([0])]))
  // v0 with one lookup table
  if (version === 'lookup')
    return new Uint8Array(
      Buffer.concat([Buffer.from([0x80]), ...parts, Buffer.from([1]), crypto.randomBytes(32), Buffer.from([1, 0, 0])]),
    )
  return new Uint8Array(Buffer.concat(parts))
}

const ESC = APPROVED_ESCROWS.devnet[0]
const TOKEN = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'
const SYS = '11111111111111111111111111111111'
const [BUYER, OP, CFG, MINT, BUYER_USDC, ORDER, VAULT, TREASURY, SELLER, THIEF] = Array.from({ length: 10 }, key)

const pay = (name, usdc, o = {}) => ({
  program: o.program ?? ESC,
  accounts: [o.buyer ?? BUYER, OP, CFG, MINT, BUYER_USDC, ORDER, VAULT, TOKEN, SYS],
  data: Buffer.concat([
    disc(name),
    u64(7),
    raw(o.seller ?? SELLER),
    u64(Math.round(usdc * 1e6)),
    u64(1_800_000_000),
    ...(name === 'create_offer' ? [u64(1_790_000_000)] : []),
  ]),
})
const charge = (usdc, to = TREASURY, o = {}) => ({
  program: TOKEN,
  accounts: [o.from ?? BUYER_USDC, o.mint ?? MINT, to, o.owner ?? BUYER],
  data: Buffer.concat([Buffer.from([o.op ?? 12]), u64(Math.round(usdc * 1e6)), Buffer.from([o.dec ?? 6])]),
})
const lock = (o = {}) => ({
  program: ESC,
  accounts: [OP, CFG, ORDER, key(), key(), key(), key(), o.extra ?? OP, MINT, TOKEN, SYS],
  data: Buffer.concat([disc('lock_bond'), u64(5e6)]),
})
const complain = (o = {}) => ({ program: ESC, accounts: [o.buyer ?? BUYER, CFG, ORDER], data: disc('open_dispute') })

const buy = { kind: 'buy', price: 40, networkFee: 0.05 }
const offer = { kind: 'offer', price: 30, networkFee: 0.05 }
const complaint = { kind: 'complaint' }
const NO = 'tx_not_allowed'

const cases = [
  // what the server really sends
  ['purchase', [pay('create_order', 40), charge(0.05)], buy, 'signs'],
  ['purchase with collateral', [pay('create_order', 40), lock(), charge(0.05)], buy, 'signs'],
  ['purchase with no network charge', [pay('create_order', 40)], buy, 'signs'],
  ['offer', [pay('create_offer', 30), charge(0.05, VAULT)], offer, 'signs'],
  ['complaint', [complain()], complaint, 'signs'],
  // the price
  ['price over what is shown', [pay('create_order', 40.01), charge(0.05)], buy, 'price_changed'],
  ['price under what is shown', [pay('create_order', 39.99), charge(0.05)], buy, 'price_changed'],
  ['price of zero', [pay('create_order', 0)], { ...buy, price: 0 }, NO],
  ['EUR listing, rate moved 1 %', [pay('create_order', 40.4)], { ...buy, slack: FIAT_SLACK }, 'signs'],
  ['EUR listing, rate moved down', [pay('create_order', 39)], { ...buy, slack: FIAT_SLACK }, 'signs'],
  ['EUR listing, 3 % more', [pay('create_order', 41.2)], { ...buy, slack: FIAT_SLACK }, 'price_changed'],
  ['offer for more', [pay('create_offer', 300), charge(0.05, VAULT)], offer, 'price_changed'],
  // the network charge
  ['charge over what is shown', [pay('create_order', 40), charge(0.06)], buy, NO],
  ['two charges', [pay('create_order', 40), charge(0.05), charge(0.05)], buy, NO],
  ['charge from another account', [pay('create_order', 40), charge(0.05, TREASURY, { from: key() })], buy, NO],
  ['charge in another token', [pay('create_order', 40), charge(0.05, TREASURY, { mint: key() })], buy, NO],
  ['charge with other decimals', [pay('create_order', 40), charge(0.05, TREASURY, { dec: 9 })], buy, NO],
  ['approve instead of transfer', [pay('create_order', 40), charge(0.05, THIEF, { op: 13 })], buy, NO],
  ['offer: charge outside its vault', [pay('create_offer', 30), charge(0.05)], offer, NO],
  // other things a hacked server could ask for
  ['another program', [pay('create_order', 40, { program: key() })], buy, NO],
  ['another program next to the purchase', [pay('create_order', 40), { ...lock(), program: key() }], buy, NO],
  [
    'SOL transfer next to the purchase',
    [
      pay('create_order', 40),
      { program: SYS, accounts: [BUYER, THIEF], data: Buffer.concat([Buffer.from([2, 0, 0, 0]), u64(1e9)]) },
    ],
    buy,
    NO,
  ],
  ['only a token transfer', [charge(0.05, THIEF)], buy, NO],
  ['two purchases', [pay('create_order', 40), pay('create_order', 40)], buy, NO],
  ['another buyer', [pay('create_order', 40, { buyer: THIEF })], buy, NO],
  ['the buyer as seller', [pay('create_order', 40, { seller: BUYER })], buy, NO],
  ['nobody as seller', [pay('create_order', 40, { seller: SYS })], buy, NO],
  [
    'post_bond hidden behind a purchase',
    [
      pay('create_order', 40),
      { ...pay('post_bond', 40), data: Buffer.concat([disc('post_bond'), u64(1), u64(5e6), Buffer.alloc(10)]) },
    ],
    buy,
    NO,
  ],
  ['collateral that uses the buyer', [pay('create_order', 40), lock({ extra: BUYER })], buy, NO],
  ['two collaterals', [pay('create_order', 40), lock(), lock()], buy, NO],
  ['an offer when buying', [pay('create_offer', 40)], buy, NO],
  ['a purchase when offering', [pay('create_order', 30)], offer, NO],
  ['a purchase when complaining', [pay('create_order', 40)], complaint, NO],
  ['a complaint plus a transfer', [complain(), charge(0.05, THIEF)], complaint, NO],
  ['a complaint by somebody else', [complain({ buyer: THIEF })], complaint, NO],
  ['nothing at all', [], buy, NO],
]
for (const [name, ixs, intent, want] of cases) {
  const got = verdict(message(OP, ixs), BUYER, 'devnet', intent)
  ok(got === want, `${name}: ${got}, expected ${want}`)
}
const good = [pay('create_order', 40), charge(0.05)]
ok(verdict(message(OP, good, 0), BUYER, 'devnet', buy) === 'signs', 'v0 message without tables')
ok(verdict(message(OP, good, 'lookup'), BUYER, 'devnet', buy) === NO, 'v0 message with a lookup table')
ok(verdict(message(BUYER, good), BUYER, 'devnet', buy) === NO, 'the user as fee payer')
ok(verdict(message(OP, good), BUYER, 'mainnet', buy) === NO, 'mainnet: nothing is approved yet')
ok(APPROVED_ESCROWS.mainnet.length === 0 && !APPROVED_ESCROWS.mainnet.includes(ESC), 'mainnet list is empty')
ok(verdict(message(OP, good), BUYER, 'testnet', buy) === NO, 'unknown network')
ok(verdict(new Uint8Array([1, 2, 3]), BUYER, 'devnet', buy) === NO, 'garbage')
ok(verdict(message(OP, good).slice(0, -5), BUYER, 'devnet', buy) === NO, 'cut message')

// Price shown for listings in the seller's currency: same formula as the server when it creates the order.
const eur = { price_usdc: 108, price_fiat: 100, currency: 'EUR' }
ok(livePrice(eur, { eur: 0.85 }) === 117.65, 'EUR listing at the current rate')
ok(livePrice(eur, undefined) === 108 && livePrice(eur, { gbp: 0.7 }) === 108, 'no rate: the published conversion')
ok(livePrice({ price_usdc: 40, price_fiat: null, currency: null }, { eur: 0.85 }) === 40, 'USDC listing untouched')

if (process.env.SIDES_APP_DIR) {
  const dir = path.resolve(process.env.SIDES_APP_DIR)
  const need = createRequire(path.join(dir, 'package.json'))
  const X = need('./api/_chain.js')
  const W = need('@solana/web3.js')
  const kp = () => W.Keypair.generate().publicKey
  const [op, buyer, seller] = [kp(), kp(), kp()]
  const cfg = { operator: op, mint: X.pk(X.net().usdcMint), treasury: kp() }
  const me = buyer.toBase58()
  const end = Math.floor(Date.now() / 1000) + 86400
  const wire = (ixs) => {
    const tx = new W.Transaction({ feePayer: op, recentBlockhash: SYS })
    tx.add(...ixs)
    const bytes = new Uint8Array(tx.serialize({ requireAllSignatures: false, verifySignatures: false }))
    return new Uint8Array(getTransactionDecoder().decode(bytes).messageBytes)
  }
  const srv = (name, ixs, intent, want = 'signs') => {
    const got = verdict(wire(ixs), me, X.net().network, intent)
    ok(got === want, `server ${name}: ${got}, expected ${want}`)
  }
  for (const price of [1, 19.99, 40, 117.65, 10000]) {
    const o = X.ixCreateOrder(cfg, me, 9, seller.toBase58(), X.units(price), end)
    const f = X.ixCreateOffer(cfg, me, 9, seller.toBase58(), X.units(price), end, end - 3600)
    const b = X.ixLockBond(cfg, o.order, X.bondListingPda(seller, 5), op, 5_000_000)
    const fee = X.ixNetworkFee(cfg, me, X.units(0.05))
    srv(`purchase ${price}`, [o.ix, fee], { kind: 'buy', price, networkFee: 0.05 })
    srv(`purchase ${price} with collateral`, [o.ix, b.ix, fee], { kind: 'buy', price, networkFee: 0.05 })
    srv(`offer ${price}`, [f.ix, X.ixOfferHold(cfg, me, f.order, X.units(0.05))], {
      kind: 'offer',
      price,
      networkFee: 0.05,
    })
    srv(
      `purchase ${price} shown cheaper`,
      [o.ix, fee],
      { kind: 'buy', price: price - 0.01, networkFee: 0.05 },
      price === 0.01 ? NO : 'price_changed',
    )
    srv(`complaint ${price}`, [X.ixOpenDispute(me, o.order)], { kind: 'complaint' })
  }
  const bond = X.ixPostBond(cfg, me, 5n, 5_000_000, 5000, end)
  srv('collateral deposit when buying', [bond.ix], { kind: 'buy', price: 5, networkFee: 0.05 }, NO)
  console.log(`server code: ${dir}`)
}

console.log(`${fail ? '✘' : '✔'} tx guard: ${pass} ok, ${fail} failed`)
if (fail) process.exit(1)
