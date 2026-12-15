// Offline test of the chat safety filter (src/features/market/chat-filter.ts, feedback Papito 15-dic): links, scam bait,
// repeats and floods are blocked; received links are masked. `npm test` runs it.
import { chatBlock, maskLinks, RATE_MAX } from '../src/features/market/chat-filter.ts'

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
ok(block('new one', flood) === 'Too fast', 'rate limit')
ok(block('new one', flood.slice(1)) === null, 'under rate limit')
ok(
  block(
    'new one',
    flood.map((m) => ({ ...m, at: now - 60_000 })),
  ) === null,
  'rate window passed',
)

ok(maskLinks('go to https://evil.xyz/claim now') === 'go to [link] now', 'mask url')
ok(maskLinks('t.me/x and bit.ly/y') === '[link] and [link]', 'mask two')
ok(maskLinks('nothing here.') === 'nothing here.', 'mask none')

console.log(`chat filter: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
