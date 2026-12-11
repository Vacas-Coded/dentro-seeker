import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { type ReactNode, useState } from 'react'

import { WalletAuthUnavailable } from '@/api/wallet-auth'
import { useSession } from '@/features/session/use-session'
import { ToolsUiStatusAlert } from '@/features/tools/ui/tools-ui-status-alert'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'
import { errorText } from '@/features/dentro/dentro-errors'

/** Renders children only with a connected wallet and a Dentro session; otherwise asks for the missing step. */
export function SessionUiGate({ children, why }: { children: ReactNode; why: string }) {
  const { address, session, wallet, signIn } = useSession()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (address && session) return <>{children}</>

  async function handleSignIn() {
    setBusy(true)
    setError(null)
    try {
      await signIn()
    } catch (e) {
      setError(e instanceof WalletAuthUnavailable ? 'Wallet sign-in is not available yet.' : errorText(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="w-full gap-3 p-4">
      <Card.Body className="gap-3">
        <Card.Title className="text-lg font-bold">{address ? 'Sign in to Dentro' : 'Connect your wallet'}</Card.Title>
        <Card.Description>{why}</Card.Description>
        {error ? <ToolsUiStatusAlert description={error} status="danger" title="Could not sign in" /> : null}
        {address ? (
          <Button isDisabled={busy} onPress={() => void handleSignIn()}>
            {busy ? 'Waiting for wallet...' : 'Sign in with wallet'}
          </Button>
        ) : (
          <WalletUiConnectButton connect={wallet.connect}>Connect wallet</WalletUiConnectButton>
        )}
      </Card.Body>
    </Card>
  )
}
