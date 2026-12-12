// MWA sign-in output encoding (no app imports, so scripts/test-mwa-encoding.mjs can load it with plain Node).
import { getBase64Decoder } from '@solana/kit'

const b64 = getBase64Decoder()
const B64_TEXT = /^[A-Za-z0-9+/_-]+={0,2}$/

/**
 * MWA returns `signed_message` / `signature` of `signIn` as base64 strings, and @wallet-ui turns them into bytes with
 * TextEncoder (the bytes of the base64 text, not the decoded bytes). Base64-encoding those again sent the API a
 * base64 of base64 -> 400 bad_message (seen on Seeker + Phantom, 12-Dec). Send the base64 text as is; real raw
 * bytes (a wallet that already decoded them) are base64-encoded.
 * Only `signIn` has this problem: signMessages / signTransactions go through the MWA protocol-kit wrapper, which
 * decodes the base64 payloads into real bytes.
 */
export function mwaFieldToBase64(value: Uint8Array | string): string {
  if (typeof value === 'string') return value
  const text = new TextDecoder().decode(value)
  return B64_TEXT.test(text) && text.length % 4 !== 1 ? text : b64.decode(value)
}
