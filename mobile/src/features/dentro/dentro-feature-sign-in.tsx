import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { useState } from 'react'

import { WalletAuthUnavailable } from '@/api/wallet-auth'
import { errorText } from '@/features/dentro/dentro-errors'
import { useSession } from '@/features/session/use-session'
import { ToolsUiStatusAlert } from '@/features/tools/ui/tools-ui-status-alert'

// Sign In With Solana against the Dentro API (wallet_challenge -> MWA signIn -> wallet_login). Token kept in SecureStore.
export function DentroFeatureSignIn() {
  const { session, signIn, signOut } = useSession()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handlePress() {
    setBusy(true)
    setError(null)
    try {
      await signIn()
    } catch (e) {
      setError(e instanceof WalletAuthUnavailable ? 'Wallet sign-in is coming to Dentro soon.' : errorText(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="w-full gap-3 p-4">
      <Card.Body className="gap-3">
        <Card.Title className="text-lg font-bold">{session ? 'Signed in to Dentro' : 'Sign in to Dentro'}</Card.Title>
        <Card.Description>
          {session
            ? `${session.display_name ? `Hello ${session.display_name}. ` : ''}Session valid until ${new Date(session.expires_at).toLocaleDateString()}.`
            : 'Use your wallet as your Dentro account. No email or password.'}
        </Card.Description>
        {error ? <ToolsUiStatusAlert description={error} status="danger" title="Sign-in failed" /> : null}
        {session ? (
          <Button variant="ghost" onPress={() => void signOut()}>
            Sign out of Dentro
          </Button>
        ) : (
          <Button isDisabled={busy} variant="outline" onPress={() => void handlePress()}>
            {busy ? 'Waiting for wallet...' : 'Sign in with wallet'}
          </Button>
        )}
      </Card.Body>
    </Card>
  )
}
