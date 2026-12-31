// Every reason of "Report a problem" must be one the server accepts: any other text answers bad_reason and the payment is
// not frozen. Compares src/features/tickets/report-reasons.ts with REPORT_REASONS in api/orders.js. `npm test` runs it.
//   SIDES_APP_DIR=../../sides-app node scripts/…   compares with that checkout instead of the copy in this repo
import { readFileSync } from 'node:fs'
import path from 'node:path'

import { REPORT_REASONS } from '../src/features/tickets/report-reasons.ts'

const dir = process.env.SIDES_APP_DIR || path.join(import.meta.dirname, '../..')
const source = readFileSync(path.join(dir, 'api/orders.js'), 'utf8').match(/const REPORT_REASONS = (\[.*?\]);/s)
if (!source) throw new Error('REPORT_REASONS not found in api/orders.js')
const server = JSON.parse(source[1])
const sent = REPORT_REASONS.map((r) => r.send)
const refused = sent.filter((r) => !server.includes(r))
const missing = server.filter((r) => !sent.includes(r))
console.log(`report reasons: ${sent.length} sent · refused by the server: ${refused.join(', ') || 'none'}`)
if (refused.length || missing.length) {
  console.log(`missing in the app: ${missing.join(', ') || 'none'}`)
  process.exit(1)
}
