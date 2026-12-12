// Offline test of the wallet sign-in encoding (MWA signIn -> @wallet-ui -> mwaFieldToBase64 -> POST /me wallet_login).
//   node scripts/test-mwa-encoding.mjs                     encoding round trip only (runs in CI)
//   SIDES_APP_DIR=../sides-app node scripts/...            also calls the real server login() of sides-app api/_walletauth.js
// A node ed25519 key signs the SIWS text the way a wallet builds it (with and without a URI line); the MWA result is base64
// text, @wallet-ui's stringToUint8Array TextEncodes it, the app turns it back into the string sent to the API.
import crypto from 'node:crypto'
import { createRequire } from 'node:module'
import path from 'node:path'

import { getBase64Decoder } from '@solana/kit'

import { mwaFieldToBase64 } from '../src/api/mwa-encoding.ts'

let pass = 0
let fail = 0
const ok = (cond, name) => {
  if (cond) pass++
  else {
    fail++
    console.log('FAIL ' + name)
  }
}

// @wallet-ui/core stringToUint8Array, as used by convertSignInResult in @wallet-ui/react-native-kit
const stringToUint8Array = (value) => (value instanceof Uint8Array ? value : new TextEncoder().encode(value))
// What v0.3.0 sent (base64 of the TextEncoded base64 text)
const oldEncoding = (bytes) => getBase64Decoder().decode(bytes)

const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
function b58enc(buf) {
  let n = BigInt('0x' + (Buffer.from(buf).toString('hex') || '0'))
  let s = ''
  while (n > 0n) {
    s = B58[Number(n % 58n)] + s
    n /= 58n
  }
  for (const x of buf) {
    if (x !== 0) break
    s = '1' + s
  }
  return s
}

const key = crypto.generateKeyPairSync('ed25519')
const pub = key.publicKey.export({ format: 'der', type: 'spki' }).subarray(12)
const address = b58enc(pub)

let W = null
if (process.env.SIDES_APP_DIR) {
  process.env.SIDES_SESSION_SECRET = 'test-secret-test-secret-test-secret-0123'
  process.env.SIDES_NETWORK = 'devnet'
  process.env.SUPABASE_URL = 'http://sb.test'
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test'
  W = createRequire(import.meta.url)(path.resolve(process.env.SIDES_APP_DIR, 'api/_walletauth.js'))
}

function fieldsFor(domain) {
  if (W) return W.challenge(null, Date.now(), domain).fields
  const issuedAt = new Date().toISOString()
  const expirationTime = new Date(Date.now() + 5 * 60e3).toISOString()
  return {
    domain,
    statement: 'Sign in to Dentro',
    version: '1',
    chainId: 'devnet',
    nonce: 'a'.repeat(32),
    issuedAt,
    expirationTime,
  }
}

// SIWS text as a wallet builds it from the signInPayload (the app sends chainId "solana:devnet")
function walletText(f, uri) {
  return (
    `${f.domain} wants you to sign in with your Solana account:\n${address}\n\n${f.statement}\n\n` +
    (uri ? `URI: ${uri}\n` : '') +
    `Version: ${f.version}\nChain ID: solana:devnet\nNonce: ${f.nonce}\nIssued At: ${f.issuedAt}\nExpiration Time: ${f.expirationTime}`
  )
}

function serverLogin(body) {
  if (W) {
    try {
      return { ok: true, res: W.login(body) }
    } catch (e) {
      return { ok: false, code: e.message }
    }
  }
  // Without the server: the API base64-decodes signedMessage and needs the exact signed bytes back.
  const msg = Buffer.from(body.signedMessage, 'base64')
  const verified = crypto.verify(null, msg, key.publicKey, Buffer.from(body.signature, 'base64'))
  return verified && msg.toString('utf8').includes(' wants you to sign in')
    ? { ok: true }
    : { ok: false, code: 'bad_message' }
}

for (const uri of [null, 'https://sides-preview.vercel.app']) {
  const label = uri ? 'with URI' : 'without URI'
  const text = walletText(fieldsFor('sides-preview.vercel.app'), uri)
  const sig = crypto.sign(null, Buffer.from(text, 'utf8'), key.privateKey)
  // MWA sign_in_result
  const mwa = { signed_message: Buffer.from(text).toString('base64'), signature: sig.toString('base64') }
  // @wallet-ui convertSignInResult
  const output = { signedMessage: stringToUint8Array(mwa.signed_message), signature: stringToUint8Array(mwa.signature) }

  const fixed = serverLogin({
    signedMessage: mwaFieldToBase64(output.signedMessage),
    signature: mwaFieldToBase64(output.signature),
    publicKey: pub.toString('base64'),
  })
  ok(fixed.ok && (!W || fixed.res.address === address), `fixed encoding logs in (${label}) ${fixed.code || ''}`)

  const old = serverLogin({
    signedMessage: oldEncoding(output.signedMessage),
    signature: oldEncoding(output.signature),
    publicKey: pub.toString('base64'),
  })
  ok(!old.ok && old.code === 'bad_message', `old double encoding -> bad_message (${label}) got ${old.code}`)

  // A wallet/adapter that already hands raw bytes: still encoded once
  const raw = serverLogin({
    signedMessage: mwaFieldToBase64(new Uint8Array(Buffer.from(text))),
    signature: mwaFieldToBase64(new Uint8Array(sig)),
    publicKey: pub.toString('base64'),
  })
  ok(raw.ok, `raw bytes still accepted (${label}) ${raw.code || ''}`)
  // Plain strings pass through
  ok(mwaFieldToBase64(mwa.signature) === mwa.signature, `string passes through (${label})`)
}

console.log(`${W ? 'server login() of ' + process.env.SIDES_APP_DIR : 'encoding only'}: ${pass} ok, ${fail} failed`)
process.exit(fail ? 1 : 0)
