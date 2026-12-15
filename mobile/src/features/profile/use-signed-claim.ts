import { useCallback } from 'react'

import { api } from '@/api/client'
import { useSession } from '@/features/session/use-session'
import { executeWalletSignMessage } from '@/features/wallet/util/execute-wallet-sign-message'

/**
 * Daily points claim signed by the wallet (Redox, 15-dic; sides-app#690): claim_challenge → the wallet signs its text
 * (MWA signMessages) → claim_points with the text + signature. Already claimed today: no wallet prompt. Older servers
 * answer claim_challenge with a plain /me (no `message`): unsigned claim as before.
 */
export function useSignedClaim() {
  const { signMessages } = useSession().wallet
  return useCallback(async () => {
    const ch = await api.claimChallenge()
    if (typeof ch.message !== 'string' || ch.claimed_today) return api.claimPoints()
    // Base64 of what the wallet returns: the 64-byte signature or the signed payload (message + signature); the API
    // takes both. signMessages bytes are real bytes, not the signIn base64-text quirk (api/mwa-encoding.ts).
    const signature = await executeWalletSignMessage({ text: ch.message, signMessages })
    return api.claimPoints({ message: ch.message, signature })
  }, [signMessages])
}
