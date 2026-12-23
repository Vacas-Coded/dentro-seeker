// Offline test of what the app reads from /api/config (src/api/deployment.ts): the offers switch of sides-app#743.
// `npm test` runs it.
import { networkFeeOf, offersOpen, parseDeployment } from '../src/api/deployment.ts'

let pass = 0
let fail = 0
const ok = (cond, name) => {
  if (cond) pass++
  else {
    fail++
    console.log('FAIL ' + name)
  }
}
const script = (o) => 'window.SIDES_NET=Object.freeze(' + JSON.stringify(o) + ');'
const TEST_APP = { network: 'devnet', escrow: true, inbox: true, label: 'Test (net); }) network' }

ok(parseDeployment(script(TEST_APP))?.label === TEST_APP.label, 'reads the script, odd characters included')
ok(parseDeployment(script(TEST_APP) + '\n')?.network === 'devnet', 'final newline')
ok(parseDeployment('window.SIDES_NET=null;') === null, 'server without settings')
ok(parseDeployment('<html>parked</html>') === null && parseDeployment('') === null, 'not the script')
ok(parseDeployment('window.SIDES_NET=Object.freeze({broken});') === null, 'broken settings')

ok(offersOpen(parseDeployment(script(TEST_APP))), 'server before #743: offers follow the inbox')
ok(offersOpen({ ...TEST_APP, offers: true }), 'offers on')
ok(!offersOpen({ ...TEST_APP, offers: false }), 'offers off')
ok(!offersOpen({ ...TEST_APP, inbox: false }), 'no inbox, no offers')
ok(!offersOpen({ ...TEST_APP, escrow: false }), 'payments coming soon, no offers')
ok(offersOpen(null) && offersOpen(undefined), 'unknown: as before, the API decides')

ok(networkFeeOf({ network_fee: 0.1 }) === 0.1 && networkFeeOf({ network_fee: 0 }) === 0, 'network charge of the server')
ok(networkFeeOf(null) === 0.05 && networkFeeOf({}) === 0.05, 'unknown charge: 0.05, as before')
ok(networkFeeOf({ network_fee: 25 }) === 0.05 && networkFeeOf({ network_fee: -1 }) === 0.05, 'never over 1 USDC')
ok(networkFeeOf({ network_fee: '0.9' }) === 0.05, 'only numbers')

console.log(`test-deployment: ${pass} ok, ${fail} failed`)
process.exit(fail ? 1 : 0)
