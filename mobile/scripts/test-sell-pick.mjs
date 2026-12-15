// Offline test of Sell step 1 (src/features/market/market-sell-pick.ts): switching between the event ticket and a side
// event (Redox feedback 15-dic, 17:07 UTC). `npm test` runs it.
import { sellChoices, sellItem } from '../src/features/market/market-sell-pick.ts'

let pass = 0
let fail = 0
const ok = (cond, name) => {
  if (cond) pass++
  else {
    fail++
    console.log('FAIL ' + name)
  }
}

const ticket = { kind: 'transfer', id: 'General' }
const side = { kind: 'qr', id: 's2' }
const open = { tiers: 1, sides: 2, ticketsClosed: false }

// Ticket → side event → ticket again: the ticket is picked and both lists are still there.
let picked = ticket
ok(sellItem(picked, false, 's1') === ticket, 'starts on the ticket')
picked = side
ok(sellItem(picked, false, 's1').id === 's2', 'side event picked')
picked = ticket
ok(sellItem(picked, false, 's1').kind === 'transfer', 'back on the ticket')
const c = sellChoices(open)
ok(c.tickets === 'rows' && c.sides, 'ticket rows and side events still listed')

// Tickets not open: the ticket falls back to the first side event and the ticket list says why.
ok(sellItem(ticket, true, 's1').id === 's1', 'closed: first side event')
ok(sellItem(side, true, 's1').id === 's2', 'closed: keeps the picked side event')
ok(sellChoices({ ...open, ticketsClosed: true }).tickets === 'closed', 'closed: «Tickets not open»')
ok(sellItem(ticket, true, undefined) === ticket, 'closed, no side events: stays on the ticket')

// Side-only events: no ticket list.
ok(sellChoices({ tiers: 0, sides: 3, ticketsClosed: false }).tickets === null, 'side-only: no tickets')
ok(!sellChoices({ tiers: 1, sides: 0, ticketsClosed: false }).sides, 'no side events: no side list')

console.log(`sell pick: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
