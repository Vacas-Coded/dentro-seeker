// Sends a transaction the user has already signed and finds out how it ended. Once it is signed, a lost answer (no signal,
// a server error) says nothing about the money: it may already be on its way. So: ask again with the SAME signed
// transaction (it can only land once), then ask the order; never say "not charged" unless the server said so.
// Same rule as the web (sides-app#759, web/real.js submit). No app imports: scripts/test-send-signed.mjs runs it with Node.

type Answer = { state: string }
type OrderNow = { state: string; confirming?: boolean }

export type SendSigned = {
  submit: () => Promise<Answer>
  /** The order as the server sees it now. */
  read: () => Promise<OrderNow>
  /** Someone else's payment for the same listing is on its way (sides-app#665). */
  onBusy?: () => void
  sleep?: (ms: number) => Promise<unknown>
}

const TRIES = 3
const BUSY_TRIES = 20
const READS = 24
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

// Answers that can only mean "this payment was not sent", also when an earlier try got no answer.
const NOT_SENT = new Set(['insufficient_funds', 'listing_sold', 'listing_unavailable', 'tx_expired', 'tx_failed'])

const read = (e: unknown) => {
  const x = (e !== null && typeof e === 'object' ? e : {}) as {
    status?: unknown
    code?: unknown
    body?: { retry_after?: unknown }
  }
  return {
    // Only the server's own answers have an HTTP status; a network error has none.
    status: typeof x.status === 'number' ? x.status : 0,
    code: typeof x.code === 'string' ? x.code : '',
    retryAfter: Number(x.body?.retry_after) || 3,
  }
}

/**
 * Resolves with the order's state, or `confirming` if it is still not known. Rejects only when the server refused the
 * payment. For a purchase `pending` or `expired` mean it did not go through.
 */
export async function sendSigned({ submit, read: readOrder, onBusy, sleep = wait }: SendSigned): Promise<string> {
  let state = 'confirming'
  let lost = 0
  for (let busy = 0; ;) {
    try {
      state = (await submit()).state
      break
    } catch (e) {
      const { status, code, retryAfter } = read(e)
      if (code === 'someone_paying' && busy < BUSY_TRIES) {
        busy++
        onBusy?.()
        await sleep(Math.min(10, retryAfter) * 1000)
        continue
      }
      if (code === 'already_submitted') break
      if (status >= 400 && status < 500) {
        if (!lost || NOT_SENT.has(code)) throw e
        break // e.g. nothing_to_submit: the first try did arrive and the order has moved on
      }
      if (++lost >= TRIES) break
      await sleep(2000)
    }
  }
  for (let i = 0; state === 'confirming' && i < READS; i++) {
    await sleep(2500)
    const o = await readOrder().catch(() => null)
    if (o && !o.confirming) state = o.state
  }
  return state
}
