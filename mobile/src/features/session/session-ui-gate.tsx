import { useStore } from '@nanostores/react'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { type ReactNode, useState } from 'react'

import { WalletAuthUnavailable } from '@/api/wallet-auth'
import { errorText } from '@/features/dentro/dentro-errors'
import { $expired } from '@/features/session/session-store'
import { useSession } from '@/features/session/use-session'
import { ToolsUiStatusAlert } from '@/features/tools/ui/tools-ui-status-alert'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'
import { showWalletMissing } from '@/features/wallet/ui/wallet-ui-missing'
import { isWalletNotFound } from '@/features/wallet/util/wallet-errors'
import { useT } from '@/i18n/i18n'

/**
 * Renders children only with a connected wallet and a Dentro session; otherwise asks for the missing step.
 * `fallback` is shown under the sign-in card (e.g. tickets saved on the phone after a session expired).
 */
export function SessionUiGate({ children, why, fallback }: { children: ReactNode; why: string; fallback?: ReactNode }) {
  const t = useT()
  const { address, session, wallet, signIn } = useSession()
  const expired = useStore($expired)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (address && session) return <>{children}</>

  async function handleSignIn() {
    setBusy(true)
    setError(null)
    try {
      await signIn()
    } catch (e) {
      if (isWalletNotFound(e)) showWalletMissing()
      setError(e instanceof WalletAuthUnavailable ? t('Wallet sign-in is not available yet.') : errorText(e))
    } finally {
      setBusy(false)
    }
  }

  const title = expired ? t('Session expired') : address ? t('Sign in to Dentro') : t('Connect your wallet')
  const description = expired
    ? t('For your security, sign in again with your wallet: one tap, nothing is paid.')
    : address
      ? `${why} ${t('Signing in is free: your wallet signs a message, no transaction.')}`
      : why

  return (
    <>
      <Card className="w-full gap-3 p-4">
        <Card.Body className="gap-3">
          <Card.Title className="font-sans text-lg font-bold">{title}</Card.Title>
          <Card.Description>{description}</Card.Description>
          {error ? <ToolsUiStatusAlert description={error} status="danger" title={t('Could not sign in')} /> : null}
          {address ? (
            <Button isDisabled={busy} onPress={() => void handleSignIn()}>
              {busy ? t('Waiting for wallet...') : expired ? t('Sign in again') : t('Sign in with wallet')}
            </Button>
          ) : (
            <WalletUiConnectButton connect={wallet.connect}>{t('Connect wallet')}</WalletUiConnectButton>
          )}
        </Card.Body>
      </Card>
      {fallback}
    </>
  )
}
