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
const js = (code) => 'data:text/javascript,' + encodeURIComponent(code)
const extra = { apiBase: 'https://dentro.cloud/api', identityUri: 'https://dentro.cloud', network: net }
const cluster = (id) => `({ label, url }) => ({ id: 'solana:${id}', label, url })`
const stubs = {
  'expo-constants': `export default { expoConfig: { extra: ${JSON.stringify(extra)} } }`,
  'react-native-mmkv': `export const createMMKV = () => ({ getString: (k) => globalThis.__store[k], set: (k, v) => { globalThis.__store[k] = v } })`,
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

console.log(`${fail ? '✘' : '✔'} network ${net}: ${pass} ok, ${fail} failed`)
if (fail) process.exit(1)
