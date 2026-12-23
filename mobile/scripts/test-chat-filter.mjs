// Offline test of the chat safety filter (src/features/market/chat-filter.ts, feedback Papito 15-dic): links, scam bait,
// repeats and floods are blocked; received links are masked; server refusals map to short reasons; chat paging stays
// bounded (chat-paging.ts). `npm test` runs it.
import {
  BLOCK_MAX,
  blockableAuthor,
  isBlocked,
  parseBlocked,
  visibleMessages,
  withBlocked,
  withoutBlocked,
} from '../src/features/market/chat-blocks.ts'
import { chatBlock, chatRefusal, maskLinks, MAX_LEN, RATE_MAX } from '../src/features/market/chat-filter.ts'
import {
  CHAT_KEEP,
  CHAT_PAGE,
  canLoadOlder,
  EMPTY_CHAT,
  withNewest,
  withOlder,
} from '../src/features/market/chat-paging.ts'

let pass = 0
let fail = 0
const ok = (cond, name) => {
  if (cond) pass++
  else {
    fail++
    console.log('FAIL ' + name)
  }
}

const now = 1_000_000
const block = (s, sent = []) => chatBlock(s, sent, now)

for (const s of [
  'go to https://evil.xyz/claim',
  'www.evil.com',
  'join t.me/freeairdrop',
  'bit.ly/abc',
  'evil dot com',
  'evil (dot) com',
  'evil[.]io',
  'evil punto com',
  'discord.gg/xyz',
  'HTTP://X',
]) {
  ok(block(s) === 'No links', `link: ${s}`)
}

for (const s of [
  'send me your seed phrase',
  'what is your private key',
  'Claim your airdrop now',
  'DM me for tickets',
  'pásame tu frase semilla',
  'escríbeme por privado',
  'reclama el airdrop',
]) {
  ok(block(s) === 'Looks like a scam', `bait: ${s}`)
}

for (const s of [
  'See you at the venue. Come early!',
  'Price is 1.5 SOL',
  'Nos vemos a las 18.30',
  'gm, anyone going to the side event?',
  'e.g. the main stage',
]) {
  ok(block(s) === null, `clean: ${s}`)
}

ok(block('hello', [{ body: 'Hello ', at: now - 5_000 }]) === 'Already sent', 'repeat')
ok(block('hello', [{ body: 'hello', at: now - 600_000 }]) === null, 'old repeat ok')
const flood = Array.from({ length: RATE_MAX }, (_, i) => ({ body: `m${i}`, at: now - 1_000 * i }))
ok(block('new one', flood) === 'Too fast · wait', 'rate limit')
ok(block('new one', flood.slice(1)) === null, 'under rate limit')
ok(
  block(
    'new one',
    flood.map((m) => ({ ...m, at: now - 60_000 })),
  ) === null,
  'rate window passed',
)

ok(block('y'.repeat(MAX_LEN + 1)) === 'Too long', 'too long')
ok(block('y'.repeat(MAX_LEN)) === null, 'max length ok')

// Server refusals (sides-app#690) and older servers.
ok(chatRefusal('chat_link', 400) === 'No links', 'server chat_link')
ok(chatRefusal('chat_too_long', 400) === 'Too long', 'server chat_too_long')
ok(chatRefusal('chat_offensive', 400) === 'Not allowed', 'server chat_offensive')
ok(chatRefusal('chat_repeat', 400) === 'Already sent', 'server chat_repeat')
ok(chatRefusal('chat_rate', 429) === 'Too fast · wait', 'server chat_rate')
ok(chatRefusal('rate_limited', 429) === 'Too fast · wait', 'old server rate_limited')
ok(chatRefusal('bad_body', 400) === 'Not allowed', 'old server bad_body')
ok(chatRefusal('not_signed_in', 401) === null, 'other errors pass through')

ok(maskLinks('go to https://evil.xyz/claim now') === 'go to [link] now', 'mask url')
ok(maskLinks('t.me/x and bit.ly/y') === '[link] and [link]', 'mask two')
ok(maskLinks('nothing here.') === 'nothing here.', 'mask none')

// Paging (Redox 15-dic): last 50, older pages with before=, never more than CHAT_KEEP held.
const msg = (id, extra = {}) => ({
  id,
  kind: 'user',
  body: `m${id}`,
  deleted: false,
  at: '',
  author: null,
  mine: false,
  ...extra,
})
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => msg(a + i))
let w = withNewest(EMPTY_CHAT, { messages: range(951, 1000), more: true })
ok(w.items.length === CHAT_PAGE && w.items[0].id === 951 && w.more && canLoadOlder(w), 'first page: 50 + more')
w = withNewest(w, { messages: [...range(953, 1000), msg(1001), msg(1002)], more: true })
ok(w.items.length === 52 && w.items[0].id === 951 && w.items.at(-1).id === 1002, 'poll adds new, keeps older')
w = withNewest(w, { messages: range(953, 1002).map((m) => (m.id === 990 ? { ...m, deleted: true } : m)), more: true })
ok(w.items.find((m) => m.id === 990).deleted === true, 'poll updates deletions')
w = withOlder(w, { messages: range(901, 950), more: true })
ok(w.items.length === 102 && w.items[0].id === 901 && w.more, 'older page prepended')
w = withOlder(w, { messages: range(1, 900).slice(-50), more: false })
ok(w.items[0].id === 851 && !w.more && !canLoadOlder(w), 'last older page: no more')
let big = withNewest(EMPTY_CHAT, { messages: range(701, 750), more: true })
for (let b = 700; b > 0 && canLoadOlder(big); b -= 50)
  big = withOlder(big, { messages: range(b - 49, b), more: b > 50 })
ok(big.items.length === CHAT_KEEP && !canLoadOlder(big), `older pages stop at ${CHAT_KEEP}`)
for (let i = 751; i < 1100; i += 10) big = withNewest(big, { messages: range(i - 40, i + 9), more: true })
ok(
  big.items.length === CHAT_KEEP && big.items.at(-1).id === 1100 && big.more,
  'polling drops the oldest beyond the cap',
)
const gap = withNewest(withNewest(EMPTY_CHAT, { messages: range(1, 50), more: false }), {
  messages: range(200, 249),
  more: true,
})
ok(gap.items[0].id === 200 && gap.items.length === 50 && gap.more, 'no overlap: start over from the latest page')
const old = withNewest(EMPTY_CHAT, { messages: range(41, 100) })
ok(!old.more && !canLoadOlder(old), 'old server (no more field): no older pages')
ok(withOlder(old, { messages: range(41, 100) }).items.length === 60, 'old server ignores before: deduped')
ok(withNewest(EMPTY_CHAT, { messages: [], more: false }).items.length === 0, 'empty room')

// Blocked people (dApp Store policy: users must be able to block).
const ana = { id: 'a', name: 'Ana' }
const bob = { id: 'b', name: 'Bob' }
const said = (id, author, extra = {}) => ({ id, kind: 'user', mine: false, deleted: false, author, ...extra })
const talk = [
  said(1, ana),
  said(2, bob),
  said(3, ana, { kind: 'sides' }),
  said(4, ana, { mine: true }),
  said(5, bob, { deleted: true }),
  said(6, null),
]
const ids = (list) => list.map((m) => m.id).join()
ok(ids(visibleMessages(talk, [], [])) === '1,2,3,4,6', 'nobody blocked: only deleted ones are hidden')
ok(ids(visibleMessages(talk, [ana], [])) === '2,3,4,6', "blocked: their messages go, Dentro's notices and yours stay")
ok(ids(visibleMessages(talk, [ana], [2])) === '3,4,6', 'a reported message is hidden too')
ok(ids(visibleMessages(talk, withoutBlocked([ana], 'a'), [])) === '1,2,3,4,6', 'unblock brings the messages back')
ok(blockableAuthor(talk[0]).id === 'a', 'another person can be blocked')
ok(
  [2, 3, 5].every((i) => blockableAuthor(talk[i]) === null),
  'not Dentro, not yourself, not an unknown author',
)
ok(withBlocked([ana, bob], { id: 'a', name: 'Ana 2' }).length === 2, 'blocking twice keeps one entry')
ok(!isBlocked([ana], null) && !isBlocked([ana], 'b') && isBlocked([ana], 'a'), 'isBlocked')
ok(parseBlocked(JSON.stringify([ana, bob])).length === 2, 'saved list is read back')
for (const bad of [undefined, '', '{', 'null', '{"a":1}', '[null,1,"x",{"name":"no id"},{"id":""},{"id":7}]']) {
  ok(parseBlocked(bad).length === 0, `broken saved list: ${bad}`)
}
ok(parseBlocked('[{"id":"a"}]')[0].name === '', 'saved person without a name')
let many = []
for (let i = 0; i < BLOCK_MAX + 5; i++) many = withBlocked(many, { id: `p${i}`, name: '' })
ok(many.length === BLOCK_MAX && isBlocked(many, `p${BLOCK_MAX + 4}`) && !isBlocked(many, 'p0'), 'the list is bounded')

console.log(`chat filter: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
