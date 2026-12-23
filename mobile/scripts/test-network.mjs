// Offline test of the network setting (app.json › extra.network): runs the app's own config, host and cluster files once as
// the test build and once as a mainnet build, with the phone modules replaced by small stand-ins. `npm test` runs it.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { fileURLToPath } from 'node:url'

const net = process.env.TEST_NETWORK
if (!net) {
  const { extra } = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8')).expo
  let failed = 0
  if (!['devnet', 'mainnet'].includes(extra.network)) {
    failed++
    console.log(`FAIL app.json: unknown network ${extra.network}`)
  }
  for (const n of ['devnet', 'mainnet', 'Mainnet-typo']) {
    const r = spawnSync(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url)], {
      env: { ...process.env, TEST_NETWORK: n },
      stdio: 'inherit',
    })
    if (r.status !== 0) failed++
  }
  process.exit(failed ? 1 : 0)
}

globalThis.__store = {}
globalThis.__secure = {}
globalThis.__reminders = 0
const js = (code) => 'data:text/javascript,' + encodeURIComponent(code)
const extra = { apiBase: 'https://dentro.cloud/api', identityUri: 'https://dentro.cloud', network: net }
const cluster = (id) => `({ label, url }) => ({ id: 'solana:${id}', label, url })`
const stubs = {
  'expo-constants': `export default { expoConfig: { extra: ${JSON.stringify(extra)} } }`,
  'react-native-mmkv': `export const createMMKV = ({ id }) => {
    const box = () => (globalThis.__store[id] ??= {})
    return { getString: (k) => box()[k], set: (k, v) => { box()[k] = v }, clearAll: () => { globalThis.__store[id] = {} } }
  }`,
  'expo-secure-store': `export const getItemAsync = async (k) => globalThis.__secure[k] ?? null
    export const setItemAsync = async (k, v) => { globalThis.__secure[k] = v }
    export const deleteItemAsync = async (k) => { delete globalThis.__secure[k] }`,
  '@/api/client': `export const setAuthToken = () => {}`,
  'expo-notifications': `export const cancelAllScheduledNotificationsAsync = async () => { globalThis.__reminders = 0 }`,
  '@/i18n/i18n': `export const t = (s) => s
    export const locale = () => 'en-US'`,
  '@nanostores/react': `export const useStore = (s) => s.get()`,
  '@wallet-ui/react-native-kit': `export const createSolanaDevnet = ${cluster('devnet')}
    export const createSolanaLocalnet = ${cluster('localnet')}
    export const createSolanaMainnet = ${cluster('mainnet')}
    export const createSolanaTestnet = ${cluster('testnet')}`,
}
registerHooks({
  resolve(spec, ctx, next) {
    if (stubs[spec]) return { url: js(stubs[spec]), shortCircuit: true }
    if (spec.startsWith('@/')) {
      const url = new URL(`../src/${spec.slice(2)}.ts`, import.meta.url)
      if (!existsSync(url)) throw new Error(`not found: ${spec}`)
      return { url: url.href, shortCircuit: true, format: 'module-typescript' }
    }
    return next(spec, ctx)
  },
})

let pass = 0
let fail = 0
const ok = (cond, name) => {
  if (cond) pass++
  else {
    fail++
    console.log(`FAIL ${net}: ${name}`)
  }
}

const calls = []
globalThis.fetch = async (url) => {
  calls.push(url)
  throw new TypeError('Network request failed')
}

const { API_NETWORK, DENTRO_CLUSTER, IS_MAINNET } = await import('@/api/config')
const { explorerUrl } = await import('@/api/network')
const { currentHost, hostReady } = await import('@/api/host')
const { createClusterStore } = await import('@/features/cluster/data-access/cluster-store')
const real = net === 'mainnet'

ok(IS_MAINNET === real && API_NETWORK === (real ? 'mainnet' : 'devnet'), 'only "mainnet" turns real money on')
ok(DENTRO_CLUSTER === (real ? 'solana:mainnet' : 'solana:devnet'), 'wallet chain')
ok(
  explorerUrl(API_NETWORK, 'address/x') === `https://explorer.solana.com/address/x${real ? '' : '?cluster=devnet'}`,
  'explorer link',
)

// The own domain doesn't answer: the test build moves to the test app, a mainnet build never does.
const host = await hostReady()
ok(host === currentHost(), 'host saved')
ok(host.domain === (real ? 'dentro.cloud' : 'sides-preview.vercel.app'), `host when the domain is down: ${host.domain}`)

// Same steps as app-providers.tsx, for a new phone and for phones that come from the test build.
const start = (saved) => {
  let value = saved
  const store = createClusterStore({ cache: { get: () => value, set: (v) => (value = v) } })
  try {
    store.setCluster(DENTRO_CLUSTER)
  } catch {
    store.resetClusters()
  }
  return store
}
const old = {
  clusterId: 'solana:devnet',
  clusters: [
    { id: 'solana:devnet', url: 'https://api.devnet.solana.com' },
    { id: 'solana:testnet', url: 'https://api.testnet.solana.com' },
    { id: 'solana:localnet', url: '' },
    { id: 'solana:mainnet', url: '' },
  ],
}
for (const [name, saved] of [
  ['new phone', undefined],
  ['updated from a test build', old],
  ['very old saved value', 'solana:devnet'],
  ['saved value broken', 42],
]) {
  const s = start(saved)
  ok(s.$cluster.get().id === DENTRO_CLUSTER, `${name}: ${s.$cluster.get().id}`)
  ok(/^https:/.test(s.$cluster.get().url), `${name}: has an RPC`)
  if (!real) ok(!s.$clusters.get().find((c) => c.id === 'solana:mainnet').isEnabled, `${name}: mainnet stays off`)
}

// Session, tickets and reminders kept on the phone, when the app starts after an update.
const { startSession } = await import('@/features/core/data-access/network-change')
const { $session, $sessionLoaded } = await import('@/features/session/session-store')
const { loadQr, saveQr } = await import('@/features/tickets/tickets-store')
const QR = 'data:image/png;base64,AAAA'
const phone = async (savedNetwork) => {
  globalThis.__store['dentro-prefs'] = { lang: 'es', ...(savedNetwork ? { network: savedNetwork } : {}) }
  globalThis.__secure['dentro.session.v1'] = JSON.stringify({
    token: 'dw1.x',
    expires_at: new Date(Date.now() + 86_400_000).toISOString(),
    address: 'wallet',
    display_name: null,
  })
  globalThis.__reminders = 3
  saveQr('wallet', 'order', QR)
  $session.set(null)
  $sessionLoaded.set(false)
  await startSession()
  const kept = [!!$session.get(), loadQr('wallet', 'order') === QR, globalThis.__reminders === 3]
  ok($sessionLoaded.get(), `from ${savedNetwork}: the app finishes loading`)
  ok(globalThis.__store['dentro-prefs'].network === API_NETWORK, `from ${savedNetwork}: the network is saved`)
  ok(globalThis.__store['dentro-prefs'].lang === 'es', `from ${savedNetwork}: language and other settings stay`)
  return kept.join()
}
const ALL = 'true,true,true'
const NONE = 'false,false,false'
ok((await phone(undefined)) === (real ? NONE : ALL), 'from a build older than the setting (always devnet)')
ok((await phone('devnet')) === (real ? NONE : ALL), 'from a test build')
ok((await phone('mainnet')) === (real ? ALL : NONE), 'from a mainnet build')

// The made-up side events of the test app never reach a mainnet build.
const { EVENTS: ALL_EVENTS } = await import('@/features/catalog/catalog-data')
const { EVENTS, EVENT_IDS, eventOf } = await import('@/features/catalog/catalog')
const { SAMPLE_SIDES, withoutSamples } = await import('@/features/catalog/sample-sides')
const sides = (all) => Object.entries(all).flatMap(([id, e]) => Object.keys(e.sides).map((s) => `${id}:${s}`))
ok(
  [...SAMPLE_SIDES].every((k) => sides(ALL_EVENTS).includes(k)),
  'every sample id is in the catalogue',
)
if (real) {
  ok(!sides(EVENTS).some((k) => SAMPLE_SIDES.has(k)), 'no sample side events')
  ok(!Object.values(EVENTS).some((e) => e.sideOnly && !Object.keys(e.sides).length), 'no event with nothing to sell')
  ok(eventOf('ethdenver27') === null && !EVENT_IDS.includes('ethdenver27'), 'ETHDenver waits for its real side events')
  ok(EVENT_IDS.length === Object.keys(ALL_EVENTS).length - 1, 'the other events stay')
  ok(!Object.keys(EVENTS.token27.sideDays).length && EVENTS.token27.tiers.length > 0, 'TOKEN2049 keeps its tickets')
} else {
  ok(EVENTS === ALL_EVENTS, 'the test build keeps the whole catalogue')
}
const e = { ...ALL_EVENTS.ethdenver27, sides: { s1: 'Sample', r1: 'Real' }, sideDays: { s1: 'x', r1: 'y' } }
ok(JSON.stringify(withoutSamples({ ethdenver27: e }).ethdenver27.sides) === '{"r1":"Real"}', 'a real side event stays')

console.log(`${fail ? '✘' : '✔'} network ${net}: ${pass} ok, ${fail} failed`)
if (fail) process.exit(1)
