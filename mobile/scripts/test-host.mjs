// Offline test of the own-domain guard (src/api/host-pick.ts): the app uses dentro.cloud only when its /api/health
// answers Dentro's JSON for the same network within the timeout; otherwise sides-preview.vercel.app. `npm test` runs it.
import { FALLBACK_WEB, isDentroHealth, makeHost, pickHost } from '../src/api/host-pick.ts'

let pass = 0
let fail = 0
const ok = (cond, name) => {
  if (cond) pass++
  else {
    fail++
    console.log('FAIL ' + name)
  }
}

const P = makeHost('https://dentro.cloud', 'https://dentro.cloud/api')
const F = makeHost(FALLBACK_WEB)
ok(P.domain === 'dentro.cloud' && P.own && P.api === 'https://dentro.cloud/api', 'primary host fields')
ok(
  F.domain === 'sides-preview.vercel.app' && !F.own && F.api === 'https://sides-preview.vercel.app/api',
  'fallback fields',
)
ok(makeHost('https://Dentro.Cloud/').domain === 'dentro.cloud', 'domain is lower-case, no trailing slash')

const HEALTH = { ok: true, provider: 'helius', network: 'devnet', escrow: true }
ok(isDentroHealth(HEALTH, 'devnet'), 'health json ok')
ok(!isDentroHealth({ ...HEALTH, network: 'mainnet' }, 'devnet'), 'other network refused')
ok(!isDentroHealth({ ok: false }, 'devnet'), 'ok:false refused')
ok(!isDentroHealth('<html>parked</html>', 'devnet') && !isDentroHealth(null, 'devnet'), 'non-json refused')

const res = (status, body) => ({
  ok: status >= 200 && status < 300,
  json: async () => {
    if (typeof body === 'string') throw new SyntaxError('Unexpected token <')
    return body
  },
})
const calls = []
const fx = (impl) => async (url, init) => {
  calls.push(url)
  return impl(url, init)
}

ok(
  (await pickHost(
    P,
    F,
    'devnet',
    fx(async () => res(200, HEALTH)),
  )) === P,
  'healthy own domain -> primary',
)
ok(calls.at(-1) === 'https://dentro.cloud/api/health', 'probes <primary>/api/health')
ok(
  (await pickHost(
    P,
    F,
    'devnet',
    fx(async () => res(200, '<html>parking</html>')),
  )) === F,
  'parked html -> fallback',
)
ok(
  (await pickHost(
    P,
    F,
    'devnet',
    fx(async () => res(404, { ok: false })),
  )) === F,
  '404 -> fallback',
)
ok(
  (await pickHost(
    P,
    F,
    'devnet',
    fx(async () => {
      throw new TypeError('Network request failed')
    }),
  )) === F,
  'dns error -> fallback',
)
ok(
  (await pickHost(
    P,
    F,
    'devnet',
    fx(async () => res(200, { ...HEALTH, network: 'mainnet' })),
  )) === F,
  'mainnet -> fallback',
)
let aborted = false
const t0 = Date.now()
const slow = await pickHost(
  P,
  F,
  'devnet',
  fx(
    (_u, init) =>
      new Promise((resolve) => {
        init.signal.addEventListener('abort', () => (aborted = true))
        setTimeout(() => resolve(res(200, HEALTH)), 1000)
      }),
  ),
  150,
)
ok(slow === F && Date.now() - t0 < 900 && aborted, 'timeout -> fallback, request aborted')
const n = calls.length
ok(
  (await pickHost(
    F,
    F,
    'devnet',
    fx(async () => res(200, HEALTH)),
  )) === F && calls.length === n,
  'same host: no probe',
)

console.log(`${fail ? 'FAILED' : 'OK'} host guard ${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
