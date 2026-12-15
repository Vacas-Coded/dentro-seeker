// Offline test of the ticket reminder plan (src/features/tickets/tickets-reminders-plan.ts): which local notifications
// a bought ticket gets and when. `npm test` runs it.
import { needsPermission, planReminders, REMINDER_PREFIX } from '../src/features/tickets/tickets-reminders-plan.ts'

let pass = 0
let fail = 0
const ok = (cond, name) => {
  if (cond) pass++
  else {
    fail++
    console.log('FAIL ' + name)
  }
}

const H = 3_600_000
const EVENTS = {
  conf: {
    name: 'Conf 2027',
    start: '2027-04-20T20:00:00Z',
    end: '2027-04-23T00:00:00Z',
    sides: { s1: 'Builders Breakfast' },
    sideDays: { s1: '2027-04-21' },
  },
}
const eventOf = (id) => EVENTS[id] ?? null
const order = (id, state = 'paid', listing = {}) => ({
  id,
  role: 'buyer',
  state,
  listing: { event_id: 'conf', kind: 'transfer', side_id: null, ...listing },
})
const start = Date.parse('2027-04-20T20:00:00Z')
const end = Date.parse('2027-04-23T00:00:00Z')
const early = start - 30 * 24 * H

// Ticket for the main event, well before it starts: 24 h, 2 h and "All good?" after the end.
let p = planReminders([order('o1')], eventOf, early)
ok(p.length === 3, 'main ticket: three reminders')
ok(
  p[0].id === `${REMINDER_PREFIX}o1:h24` && p[0].at === start - 24 * H && p[0].body === 'Starts in 24 h',
  '24 h before',
)
ok(p[1].id === `${REMINDER_PREFIX}o1:h2` && p[1].at === start - 2 * H && p[1].body === 'Starts in 2 h', '2 h before')
ok(p[2].kind === 'after' && p[2].at === end + 10 * H && p[2].body.startsWith('All good?'), 'after the end')
ok(
  p.every((r) => r.title === 'Conf 2027' && r.orderId === 'o1'),
  'title is the event name',
)
ok(needsPermission(p), 'future event asks for permission')

// Deterministic: same input, same ids (scheduling again replaces, never duplicates).
ok(JSON.stringify(planReminders([order('o1')], eventOf, early)) === JSON.stringify(p), 'idempotent')

// Only future times.
p = planReminders([order('o1')], eventOf, start - 5 * H)
ok(p.map((r) => r.kind).join() === 'h2,after', '24 h already past')
p = planReminders([order('o1')], eventOf, start + H)
ok(p.map((r) => r.kind).join() === 'after' && !needsPermission(p), 'event started: only "All good?"')
ok(planReminders([order('o1')], eventOf, end + 11 * H).length === 0, 'all past: nothing')

// Sold, refunded, unfinished or seller-side orders, and unknown events: nothing (sync cancels what was scheduled).
for (const s of ['released', 'refunded', 'refund_due', 'pending']) {
  ok(planReminders([order('o1', s)], eventOf, early).length === 0, `state ${s}: nothing`)
}
ok(planReminders([{ ...order('o1'), role: 'seller' }], eventOf, early).length === 0, 'seller: nothing')
ok(planReminders([order('o1', 'paid', { event_id: 'nope' })], eventOf, early).length === 0, 'unknown event')
ok(
  planReminders([order('o1', 'issue'), order('o2', 'dispute')], eventOf, early).length === 6,
  'issue/dispute still live',
)

// Side-event QR with only a day: "Tomorrow" the evening before and "All good?" the morning after.
p = planReminders([order('q1', 'paid', { kind: 'qr', side_id: 's1' })], eventOf, early)
const day = Date.parse('2027-04-21T20:00:00Z')
ok(p.length === 2 && p[0].body === 'Tomorrow' && p[0].at === day - 6 * H, 'side: tomorrow')
ok(p[1].at === day + 34 * H && p.every((r) => r.title === 'Builders Breakfast'), 'side: after, side name as title')

console.log(`reminders plan: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
