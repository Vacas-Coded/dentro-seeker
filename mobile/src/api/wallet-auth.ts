// Wallet sign-in (Sign In With Solana through Mobile Wallet Adapter) against /api/me.
// Contract from Redox-Coding/sides-app#475 (not deployed yet: until it is, the live API answers
// with an error and `walletSignIn` throws a WalletAuthUnavailable error the UI can show calmly).
//
//   POST /me {action:"wallet_challenge"} -> {ok, message|null, fields:{domain, statement, version, chainId, nonce,
//                                           issuedAt, expirationTime}, expires_at}
//   POST /me {action:"wallet_login", signedMessage, signature, publicKey} -> {ok, token:"dw1.…", token_type:"Bearer",
//                                           expires_at, address, profile}
// Then `Authorization: Bearer dw1.…` on every authenticated call (valid 30 days).
import type { SignInOutput, SignInPayload } from '@wallet-ui/react-native-kit'

import { ApiError, apiFetch, setAuthToken } from '@/api/client'
import { hostReady } from '@/api/host'
import { mwaFieldToBase64 } from '@/api/mwa-encoding'

export { mwaFieldToBase64 }

export type WalletChallenge = {
  message: string | null
  fields: {
    domain: string
    statement: string
    version: string
    chainId: string
    nonce: string
    issuedAt: string
    expirationTime: string
  }
  expires_at: string
}

export type WalletProfile = {
  id: string
  display_name: string | null
  solana_address: string | null
  created_at?: string
  [key: string]: unknown
}

export type WalletSession = {
  token: string
  token_type: 'Bearer'
  expires_at: string
  address: string
  profile: WalletProfile
}

export type WalletLoginBody =
  | { action: 'wallet_login'; signedMessage: string; signature: string; publicKey: string }
  | { action: 'wallet_login'; message: string; signature: string; address: string }

export type WalletAuthErrorCode =
  | 'bad_message'
  | 'wrong_domain'
  | 'bad_address'
  | 'address_mismatch'
  | 'wrong_network'
  | 'challenge_expired'
  | 'bad_nonce'
  | 'bad_signature'
  | 'account_blocked'
  | 'rate_limited'

export class WalletAuthUnavailable extends Error {
  constructor(readonly cause: unknown) {
    super('Wallet sign-in is not available on the Dentro API yet.')
    this.name = 'WalletAuthUnavailable'
  }
}

// `domain`: ask for the app's MWA identity host as SIWS domain (sides-app#556): the host actually in use (dentro.cloud or
// the sides-preview fallback, api/host.ts). Older APIs ignore it and answer "dentro-seeker", which still signs in (some
// wallets then warn about the domain).
export async function walletChallenge() {
  const { domain } = await hostReady()
  return apiFetch<WalletChallenge>('/me', { method: 'POST', body: { action: 'wallet_challenge', domain } })
}

/**
 * SIWS payload for MWA `signIn`. The API answers `chainId: "devnet"`; wallets and the MWA spec name chains
 * `solana:devnet` (same as the MWA authorize chain), and the API accepts both, so send the namespaced form.
 */
export function toSignInPayload(fields: WalletChallenge['fields']): SignInPayload {
  const chainId = fields.chainId && !fields.chainId.includes(':') ? `solana:${fields.chainId}` : fields.chainId
  return { ...fields, chainId }
}

export function walletLogin(body: WalletLoginBody) {
  return apiFetch<WalletSession>('/me', { method: 'POST', body })
}

/** Errors that mean the backend does not know the wallet actions yet (old deployment). */
function isUnsupported(error: unknown) {
  return (
    error instanceof ApiError &&
    (error.status === 404 ||
      error.status === 405 ||
      (error.status === 401 && error.code !== 'bad_signature' && error.code !== 'bad_nonce') ||
      error.code === 'unknown_action' ||
      error.code.startsWith('http_'))
  )
}

/**
 * Full flow: get a challenge, ask the wallet to sign it via MWA `signIn`, exchange it for a Dentro token.
 * Stores the token in the API client so authenticated calls work right after.
 */
export async function walletSignIn(signIn: (payload: SignInPayload) => Promise<SignInOutput>): Promise<WalletSession> {
  let challenge: WalletChallenge
  try {
    challenge = await walletChallenge()
  } catch (error) {
    if (isUnsupported(error)) throw new WalletAuthUnavailable(error)
    throw error
  }
  const output = await signIn(toSignInPayload(challenge.fields))
  const session = await walletLogin({
    action: 'wallet_login',
    signedMessage: mwaFieldToBase64(output.signedMessage),
    signature: mwaFieldToBase64(output.signature),
    publicKey: output.account.address,
  })
  setAuthToken(session.token, session.expires_at)
  return session
}
