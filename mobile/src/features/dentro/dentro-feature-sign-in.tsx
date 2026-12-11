import { useMutation } from '@tanstack/react-query'
import type { useMobileWallet } from '@wallet-ui/react-native-kit'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { useState } from 'react'

import { WalletAuthUnavailable, walletSignIn } from '@/api/wallet-auth'
import { ToolsUiStatusAlert } from '@/features/tools/ui/tools-ui-status-alert'
import { formatError } from '@/features/wallet/util/format-error'

type Wallet = ReturnType<typeof useMobileWallet>

// Sign In With Solana against the Dentro API (wallet_challenge -> MWA signIn -> wallet_login).
export function DentroFeatureSignIn({ signIn }: { signIn: Wallet['signIn'] }) {
  const [result, setResult] = useState<{ status: 'success' | 'danger'; title: string; description: string } | null>(
    null,
  )
  const { isPending, mutateAsync } = useMutation({ mutationFn: () => walletSignIn(signIn) })

  async function handlePress() {
    setResult(null)
    try {
      const session = await mutateAsync()
      setResult({
        status: 'success',
        title: 'Signed in to Dentro',
        description: `Hello ${session.profile?.display_name || 'there'}. Session valid until ${new Date(session.expires_at).toLocaleDateString()}.`,
      })
    } catch (error) {
      setResult(
        error instanceof WalletAuthUnavailable
          ? { status: 'danger', title: 'Not available yet', description: 'Wallet sign-in is coming to Dentro soon.' }
          : { status: 'danger', title: 'Sign-in failed', description: formatError(error) },
      )
    }
  }

  return (
    <Card className="w-full gap-3 p-4">
      <Card.Body className="gap-3">
        <Card.Title className="text-lg font-bold">Sign in to Dentro</Card.Title>
        <Card.Description>Use your wallet as your Dentro account. No email or password.</Card.Description>
        {result ? <ToolsUiStatusAlert {...result} /> : null}
        <Button isDisabled={isPending} variant="outline" onPress={() => void handlePress()}>
          {isPending ? 'Waiting for wallet...' : 'Sign in with wallet'}
        </Button>
      </Card.Body>
    </Card>
  )
}
