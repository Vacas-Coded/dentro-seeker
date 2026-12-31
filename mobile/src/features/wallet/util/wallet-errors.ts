import { IS_MAINNET } from '@/api/config'
import { tk } from '@/i18n/i18n'

// Classifies Mobile Wallet Adapter errors so every wallet step (connect, sign in, pay, report) explains them the same way.

function codeOf(error: unknown) {
  return error !== null && typeof error === 'object' && 'code' in error ? String(error.code) : ''
}

function messageOf(error: unknown) {
  if (error instanceof Error) return error.message
  if (error !== null && typeof error === 'object' && 'message' in error) return String(error.message)
  return typeof error === 'string' ? error : ''
}

/** No app on the phone answers the MWA intent (MWA native module rejects with ERROR_WALLET_NOT_FOUND). */
export function isWalletNotFound(error: unknown) {
  const code = codeOf(error)
  const message = messageOf(error)
  return (
    code === 'ERROR_WALLET_NOT_FOUND' ||
    /no installed wallet|ActivityNotFoundException|ERROR_WALLET_NOT_FOUND/i.test(message)
  )
}

/** The user closed the wallet, declined, or the MWA session ended before the wallet answered. */
export function isWalletCancelled(error: unknown) {
  const code = codeOf(error)
  const message = messageOf(error)
  return (
    code === 'ERROR_ASSOCIATION_CANCELLED' ||
    code === 'ERROR_AUTHORIZATION_FAILED' ||
    code === 'ERROR_NOT_SIGNED' ||
    code === 'ERROR_SESSION_CLOSED' ||
    code === 'Session not established: Local association cancelled by user' ||
    /CancellationException|cancelled by user|association cancelled|declined|rejected|denied|not signed|user cancel/i.test(
      message,
    )
  )
}

/** The wallet app took too long to answer (e.g. it was left in the background). */
export function isWalletTimeout(error: unknown) {
  return codeOf(error) === 'ERROR_SESSION_TIMEOUT' || /session timeout|timed out/i.test(messageOf(error))
}

/** fetch() could not reach the server: no internet, airplane mode, DNS. */
export function isNetworkError(error: unknown) {
  return error instanceof TypeError && /network request failed|failed to fetch|network/i.test(error.message)
}

export const WALLET_NOT_FOUND_TEXT = IS_MAINNET
  ? tk('No Solana wallet · install Seed Vault, Phantom or Solflare')
  : tk('No Solana wallet · install Seed Vault, Phantom or Solflare (devnet)')

/** Wallets that speak Mobile Wallet Adapter on Android (Seeker ships Seed Vault Wallet). */
export const WALLET_INSTALL_LINKS = [
  { label: 'Phantom', url: 'https://play.google.com/store/apps/details?id=app.phantom' },
  { label: 'Solflare', url: 'https://play.google.com/store/apps/details?id=com.solflare.mobile' },
] as const
