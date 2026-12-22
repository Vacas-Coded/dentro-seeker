// Offline test of linking an email with the 6-digit code (src/features/profile/profile-link.ts, sides-app#585): an address
// that wasn't proved with the code never counts as linked. `npm test` runs it.
import { cleanCode, keepOnPhone, mergeLinked, resendAt } from '../src/features/profile/profile-link.ts'

let pass = 0
let fail = 0
const ok = (cond, name) => {
  if (cond) pass++
  else {
    fail++
    console.log('FAIL ' + name)
  }
}
const NONE = { email: null, luma_email: null }
const TYPED = { email: 'typo@luma.example', luma_email: 'typo@luma.example' }
const PROVED = { email: 'ana@luma.example', luma_email: 'ana@luma.example' }
const me = (linked, email = null) => ({ ok: true, profile: { id: '1', email }, linked })

// server without the code step (today): as before, the phone's copy is used
let r = mergeLinked(me(undefined), TYPED)
ok(r.luma_email === TYPED.luma_email && !r.synced && r.unproven === null, 'older server: phone copy, as before')
ok(mergeLinked(undefined, TYPED).luma_email === TYPED.luma_email, 'profile not loaded yet: phone copy')
ok(mergeLinked(me(undefined, 'privy@x.example'), NONE).email === 'privy@x.example', 'older server: account email')

// server with the code step: only what it says
r = mergeLinked(me(NONE), TYPED)
ok(r.email === null && r.luma_email === null && r.synced, 'typed before the code existed: not linked')
ok(r.unproven === TYPED.luma_email, '...only offered to confirm')
r = mergeLinked(me(PROVED), TYPED)
ok(r.luma_email === PROVED.luma_email && r.unproven === null, 'proved on the server: the phone copy is ignored')
ok(mergeLinked(me(NONE), NONE).unproven === null, 'nothing anywhere')
ok(
  mergeLinked(me({ email: 'ana@luma.example', luma_email: null }), PROVED).unproven === null,
  'no suggestion for the address already linked',
)

// a refused link is not kept on the phone
ok(!keepOnPhone({ code: 'link_code_off', status: 503 }, true), 'codes off, server known: error shown')
ok(!keepOnPhone({ code: 'link_code_off', status: 503 }, false), 'codes off, profile not loaded: error shown')
ok(!keepOnPhone({ code: 'internal_error', status: 500 }, true) && !keepOnPhone(null, true), 'failure or offline: error')
ok(!keepOnPhone({ code: 'code_just_sent', status: 429 }, false), 'asked twice: error shown')
ok(!keepOnPhone({ code: 'bad_email', status: 400 }, false), 'bad email: error, as before')
ok(keepOnPhone({ code: 'internal_error', status: 500 }, false) && keepOnPhone(null, false), 'older server: as before')

// the code box
ok(cleanCode(' 123 456 ') === '123456', 'spaces')
ok(cleanCode('Your code: 012345.') === '012345' && cleanCode('12a34') === '1234', 'only digits, leading zero kept')
ok(cleanCode('1234567') === '123456', 'six at most')

// "Send again"
const T = Date.parse('2026-12-23T00:00:00Z')
const p = { address: 'a@b.example', expires_at: '2026-12-23T00:10:00Z', resend_at: '2026-12-23T00:01:00Z' }
ok(resendAt(p, T) === T + 60_000, 'a minute after the code')
ok(resendAt(p, T + 45_000) === T + 60_000, 'app opened again: what is left')
ok(resendAt(p, T + 3_600_000) === T + 3_600_000, 'clock ahead: right now')
ok(resendAt(p, T - 3_600_000) === T - 3_600_000 + 60_000, 'clock behind: a minute, not an hour')
ok(resendAt({ ...p, resend_at: 'x' }, T) === T, 'odd answer: right now')

console.log(`profile link: ${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
