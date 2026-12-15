// Offline test of the pay-with preview math (src/features/pay/pay-estimate.ts, feedback Redox 15-dic points 5 and 8):
// which tokens can pay, the token estimate from the last price, the "Xs ago" counter and the picked token.
// `npm test` runs it.
import { estimateIn, payableTokens, pickToken, secondsAgo } from '../src/features/pay/pay-estimate.ts'

let pass = 0
let fail = 0
const ok = (cond, name) => {
  if (cond) pass++
  else {
    fail++
    console.log('FAIL ' + name)
  }
}
const near = (a, b) => a != null && Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(b))

// estimateIn: need / price × (1 + slippage), same as the server's estimate_in
ok(near(estimateIn(25, { status: 'ok', price_usd: 100 }, 100), 0.2525), 'SOL at $100, 1% margin')
ok(near(estimateIn(25, { status: 'ok', price_usd: 100 }), 0.2525), 'default margin 100 bps')
ok(near(estimateIn(10, { status: 'ok', price_usd: 0.00002 }, 0), 500000), 'tiny price, no margin')
ok(estimateIn(25.63, { status: 'usdc', price_usd: 1 }) === 25.63, 'USDC pays 1:1, no margin')
ok(estimateIn(25, { status: 'ok', price_usd: null }) === null, 'no price')
ok(estimateIn(25, { status: 'ok', price_usd: 0 }) === null, 'zero price')
ok(estimateIn(0, { status: 'ok', price_usd: 2 }) === null, 'nothing to pay')
ok(
  estimateIn(25, { status: 'ok', price_usd: 110 }, 100) < estimateIn(25, { status: 'ok', price_usd: 100 }, 100),
  'price up → fewer tokens',
)

// payableTokens: only usdc/ok with a balance, most valuable first
const toks = [
  { mint: 'a', amount: 5, status: 'low_liquidity', value_usd: 900, price_usd: 1 },
  { mint: 'b', amount: 2, status: 'ok', value_usd: 200, price_usd: 100 },
  { mint: 'c', amount: 300, status: 'usdc', value_usd: 300, price_usd: 1 },
  { mint: 'd', amount: 0, status: 'ok', value_usd: 0, price_usd: 3 },
  { mint: 'e', amount: 1, status: 'not_enough', value_usd: 1, price_usd: 1 },
  { mint: 'f', amount: 9, status: 'ok', value_usd: null, price_usd: null },
]
ok(
  payableTokens(toks)
    .map((x) => x.mint)
    .join() === 'c,b,f',
  'valid tokens sorted by value',
)
ok(payableTokens(null).length === 0 && payableTokens(undefined).length === 0, 'no data')
ok(
  payableTokens([
    { mint: 'x', amount: 1, status: 'ok', value_usd: 30, price_usd: 30 },
    { mint: 'u', amount: 30, status: 'usdc', value_usd: 30, price_usd: 1 },
  ])[0].mint === 'u',
  'USDC first on a tie',
)

// secondsAgo
ok(secondsAgo(1000, 1000) === 0, '0 s')
ok(secondsAgo(1000, 13_999) === 12, '12 s, floored')
ok(secondsAgo(5000, 1000) === 0, 'clock skew never negative')
ok(secondsAgo(0, 99_999) === 0, 'no fetch yet')

// pickToken
const list = payableTokens(toks)
ok(pickToken(list, null)?.mint === 'c', 'default: first')
ok(pickToken(list, 'b')?.mint === 'b', 'keeps the pick')
ok(pickToken(list, 'a')?.mint === 'c', 'pick no longer valid → first')
ok(pickToken([], 'b') === null, 'empty list')

console.log(`pay estimate: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
