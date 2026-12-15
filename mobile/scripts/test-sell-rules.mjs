// Offline test of the Sell form rules (src/features/market/market-sell-rules.ts): price parsing, what blocks "Sell"
// (feedback 132eca80 / 92cf4ade) and the event search (idea aea5f96c). `npm test` runs it.
import { eventDropdown, parsePrice, searchEvents, sellBlocker } from '../src/features/market/market-sell-rules.ts'

let pass = 0
let fail = 0
const ok = (cond, name) => {
  if (cond) pass++
  else {
    fail++
    console.log('FAIL ' + name)
  }
}

for (const [s, n] of [
  ['12', 12],
  ['12,5', 12.5],
  ['12.5', 12.5],
  ['1.200,50', 1200.5],
  ['1,200.50', 1200.5],
  ['1.000.000', 1000000],
  ['50 €', 50],
  ['$ 30', 30],
]) {
  ok(parsePrice(s) === n, `parsePrice ${s}`)
}
ok(Number.isNaN(parsePrice('')) && Number.isNaN(parsePrice('abc')), 'parsePrice no number')

const qr = { ticket: false, qr: true, price: '20', rate: 0.93, usdc: 21.5 }
ok(sellBlocker(qr) === null, 'QR ready')
ok(sellBlocker({ ...qr, qr: false }) === 'Add the QR', 'QR missing')
ok(sellBlocker({ ...qr, price: '' }) === 'Add a price', 'price missing')
ok(sellBlocker({ ...qr, price: 'x' }) === 'Invalid price', 'price invalid')
ok(sellBlocker({ ...qr, rate: null }) === 'Loading...', 'rate loading')
ok(sellBlocker({ ...qr, rate: null, ratesError: true }) === 'No rate · retry', 'rate failed')
ok(sellBlocker({ ...qr, usdc: 0.5 }) === '1–10,000 USDC', 'price too low')

const tk = { ticket: true, emailOk: true, price: '', draft: null }
ok(sellBlocker(tk) === null, 'ticket: address can be asked with no price')
ok(sellBlocker({ ...tk, emailOk: false }) === 'Add your Luma email', 'ticket: email missing')
ok(sellBlocker({ ...tk, infoError: 'event_tickets_not_open' }) === 'Tickets not open', 'ticket: closed')
ok(sellBlocker({ ...tk, noAppFlow: true }) === 'Sell on web', 'ticket: upload flow')
// 92cf4ade: no price and no publish until Dentro holds the ticket
ok(sellBlocker({ ...tk, ...qr, ticket: true, draft: { custody: 'send' } }) === 'Waiting for ticket', 'ticket not held')
ok(sellBlocker({ ...tk, ...qr, ticket: true, draft: { custody: 'review' } }) === 'In review', 'ticket in review')
ok(sellBlocker({ ...tk, ...qr, ticket: true, draft: { custody: 'held' } }) === null, 'ticket held + price')
ok(sellBlocker({ ...tk, draft: { custody: 'held' } }) === 'Add a price', 'ticket held, no price')

const evs = [
  { id: 'a', title: 'ETHDenver 2027', city: 'Denver' },
  { id: 'b', title: 'TOKEN2049 Dubai', city: 'Dubai' },
  { id: 'c', title: 'Solana Breakpoint 2027', city: 'Abu Dhabi' },
  { id: 'd', title: 'Hong Kong Web3 Festival', city: 'Hong Kong' },
  { id: 'e', title: 'Mérida Crypto Day', city: 'Mérida' },
]
ok(searchEvents(evs, '').length === 0, 'search: empty')
ok(searchEvents(evs, 'token')[0]?.id === 'b', 'search: case')
ok(searchEvents(evs, 'MERIDA')[0]?.id === 'e', 'search: accents')
ok(searchEvents(evs, 'dhabi')[0]?.id === 'c', 'search: city')
ok(
  searchEvents(evs, 'hong fest')
    .map((e) => e.id)
    .join() === 'd',
  'search: every word',
)
ok(searchEvents(evs, 'den')[0]?.id === 'a', 'search: name start first')
ok(searchEvents(evs, '20', 2).length === 2, 'search: max')
const az = (q) => eventDropdown(evs, q).map((e) => e.title)
ok(az('').length === evs.length, 'dropdown: all when empty')
ok(
  az('')
    .map((x) =>
      x
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase(),
    )
    .every((x, i, a) => !i || a[i - 1].localeCompare(x) <= 0),
  'dropdown: A-Z',
)
ok(eventDropdown(evs, 'merida')[0]?.id === 'e' && eventDropdown(evs, 'merida').length === 1, 'dropdown: filters')
ok(eventDropdown(evs, 'zzz').length === 0, 'dropdown: none')

console.log(`sell rules: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
