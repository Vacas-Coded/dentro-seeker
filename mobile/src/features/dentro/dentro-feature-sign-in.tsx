import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { useStore } from '@nanostores/react'
import { useState } from 'react'

import { WalletAuthUnavailable } from '@/api/wallet-auth'
import { errorText } from '@/features/dentro/dentro-errors'
import { $expired } from '@/features/session/session-store'
import { useSession } from '@/features/session/use-session'
import { showWalletMissing } from '@/features/wallet/ui/wallet-ui-missing'
import { isWalletNotFound } from '@/features/wallet/util/wallet-errors'
import { ToolsUiStatusAlert } from '@/features/tools/ui/tools-ui-status-alert'

// Sign In With Solana against the Dentro API (wallet_challenge -> MWA signIn -> wallet_login). Token kept in SecureStore.
export function DentroFeatureSignIn() {
  const { session, signIn, signOut } = useSession()
  const expired = useStore($expired)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handlePress() {
    setBusy(true)
    setError(null)
    try {
      await signIn()
    } catch (e) {
      if (isWalletNotFound(e)) showWalletMissing()
      setError(e instanceof WalletAuthUnavailable ? 'Wallet sign-in is coming to Dentro soon.' : errorText(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="w-full gap-3 p-4">
      <Card.Body className="gap-3">
        <Card.Title className="font-sans text-lg font-bold">
          {session ? 'Signed in to Dentro' : expired ? 'Session expired' : 'Sign in to Dentro'}
        </Card.Title>
        <Card.Description>
          {session
            ? `${session.display_name ? `Hello ${session.display_name}. ` : ''}Session valid until ${new Date(session.expires_at).toLocaleDateString()}.`
            : expired
              ? 'For your security, sign in again: one tap in your wallet, nothing is paid. Your saved tickets are still here.'
              : 'Use your wallet as your Dentro account. No email or password, nothing is paid.'}
        </Card.Description>
        {error ? <ToolsUiStatusAlert description={error} status="danger" title="Sign-in failed" /> : null}
        {session ? (
          <Button variant="ghost" onPress={() => void signOut()}>
            Sign out of Dentro
          </Button>
        ) : (
          <Button isDisabled={busy} variant="outline" onPress={() => void handlePress()}>
            {busy ? 'Waiting for wallet...' : expired ? 'Sign in again' : 'Sign in with wallet'}
          </Button>
        )}
      </Card.Body>
    </Card>
  )
}
