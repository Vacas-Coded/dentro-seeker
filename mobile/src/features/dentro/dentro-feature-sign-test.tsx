import { useMutation } from '@tanstack/react-query'
import type { useMobileWallet } from '@wallet-ui/react-native-kit'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { useState } from 'react'

import { ToolsUiStatusAlert } from '@/features/tools/ui/tools-ui-status-alert'
import { ellipsify } from '@/features/wallet/util/ellipsify'
import { executeWalletSignMessage } from '@/features/wallet/util/execute-wallet-sign-message'
import { formatError } from '@/features/wallet/util/format-error'

type Wallet = ReturnType<typeof useMobileWallet>

// Proves the Mobile Wallet Adapter sign flow: the wallet signs a short text, nothing is sent on-chain.
export function DentroFeatureSignTest({
  address,
  signMessages,
}: {
  address: string
  signMessages: Wallet['signMessages']
}) {
  const [result, setResult] = useState<{ status: 'success' | 'danger'; title: string; description: string } | null>(
    null,
  )
  const { isPending, mutateAsync } = useMutation({
    mutationFn: () =>
      executeWalletSignMessage({
        text: `Dentro test message for ${address} at ${new Date().toISOString()}`,
        signMessages,
      }),
  })

  async function handlePress() {
    setResult(null)
    try {
      const signed = await mutateAsync()
      setResult({ status: 'success', title: 'Message signed', description: `Signed payload: ${ellipsify(signed, 12)}` })
    } catch (error) {
      setResult({ status: 'danger', title: 'Signing failed', description: formatError(error) })
    }
  }

  return (
    <Card className="w-full gap-3 p-4">
      <Card.Body className="gap-3">
        <Card.Title className="font-sans text-lg font-bold">Sign a test message</Card.Title>
        <Card.Description>Your wallet signs a short text. Nothing is sent and it costs nothing.</Card.Description>
        {result ? <ToolsUiStatusAlert {...result} /> : null}
        <Button isDisabled={isPending} onPress={() => void handlePress()}>
          {isPending ? 'Waiting for wallet...' : 'Sign a test message'}
        </Button>
      </Card.Body>
    </Card>
  )
}
