// Offline test of what happens after signing (src/features/wallet/util/send-signed.ts). `npm test` runs it.
import { sendSigned } from '../src/features/wallet/util/send-signed.ts'

let fail = 0
let n = 0
const api = (status, code, body) => Object.assign(new Error(code), { status, code, body })
const lost = () => new TypeError('Network request failed')
// Each list is what the server answers in order (an Error is thrown); the last one repeats.
async function run(name, submits, reads, want) {
  n++
  const next = (list, i) => list[Math.min(i, list.length - 1)]
  const seen = { submits: 0, reads: 0, busy: 0, waited: 0 }
  const give = (x) => {
    if (x instanceof Error) throw x
    return x
  }
  let got
  try {
    got = await sendSigned({
      submit: async () => give(next(submits, seen.submits++)),
      read: async () => give(next(reads, seen.reads++)),
      onBusy: () => seen.busy++,
      sleep: async (ms) => {
        seen.waited += ms
      },
    })
  } catch (e) {
    got = `throws ${e.code || e.message}`
  }
  const r = { got, ...seen }
  for (const [k, v] of Object.entries(want))
    if (r[k] !== v) {
      fail++
      console.log(`FAIL ${name}: ${k} is ${JSON.stringify(r[k])}, expected ${JSON.stringify(v)}`)
    }
}
const S = (state, confirming = false) => ({ state, confirming })

await run('paid at once', [S('paid')], [], { got: 'paid', submits: 1, reads: 0 })
await run('confirming, then paid', [S('confirming')], [S('pending', true), S('paid')], { got: 'paid', reads: 2 })
await run('one read fails', [S('confirming')], [lost(), api(503, 'db_unreachable'), S('paid')], {
  got: 'paid',
  reads: 3,
})
await run('never landed', [S('confirming')], [S('pending', true), S('expired')], { got: 'expired' })
await run('still not known: confirming, never "failed"', [S('confirming')], [S('pending', true)], {
  got: 'confirming',
  reads: 24,
})
await run('answer lost, the first try did arrive', [lost(), api(409, 'already_submitted')], [S('paid')], {
  got: 'paid',
  submits: 2,
})
await run('answer lost, it never arrived: the same one is sent again', [lost(), S('paid')], [], {
  got: 'paid',
  submits: 2,
})
await run('server error, then already finished', [api(502, 'http_502'), api(409, 'nothing_to_submit')], [S('paid')], {
  got: 'paid',
})
await run('answer lost and the session ended: ask the order', [lost(), api(401, 'token_expired')], [lost()], {
  got: 'confirming',
})
await run('no signal at all: confirming, never "not charged"', [lost()], [lost()], {
  got: 'confirming',
  submits: 3,
  reads: 24,
})
await run('answer lost, then someone else paid first', [lost(), api(409, 'listing_sold')], [], {
  got: 'throws listing_sold',
})
await run('refused: not sent', [api(400, 'insufficient_funds')], [], { got: 'throws insufficient_funds', submits: 1 })
await run('refused: nothing to submit', [api(409, 'nothing_to_submit')], [], {
  got: 'throws nothing_to_submit',
  submits: 1,
})
await run('waits for the other payment', [api(409, 'someone_paying', { retry_after: 10 }), S('paid')], [], {
  got: 'paid',
  busy: 1,
  waited: 10000,
})
await run('waits 20 times at most', [api(409, 'someone_paying')], [], { got: 'throws someone_paying', busy: 20 })
await run('paid second', [S('confirming')], [S('refund_due')], { got: 'refund_due' })

console.log(fail ? `send-signed: ${fail} FAILED` : `send-signed: ${n}/${n} OK`)
process.exit(fail ? 1 : 0)
