import { useMutation } from '@tanstack/react-query'
import type { useMobileWallet } from '@wallet-ui/react-native-kit'

import { ToolsUiActionCard } from '@/features/tools/ui/tools-ui-action-card'
import { executeWalletSignMessage } from '@/features/wallet/util/execute-wallet-sign-message'
import { useT } from '@/i18n/i18n'

export function ToolsFeatureSignMessage({
  signMessages,
}: {
  signMessages: ReturnType<typeof useMobileWallet>['signMessages']
}) {
  const t = useT()
  const { isPending, mutateAsync } = useMutation({
    mutationFn: (text: string) => executeWalletSignMessage({ text, signMessages }),
  })

  return (
    <ToolsUiActionCard
      actionLabel={t('Sign Message')}
      defaultText="Hello Solana!"
      description={t('Sign a message payload with the connected account.')}
      isLoading={isPending}
      onSubmit={async (text) => {
        const signedPayload = await mutateAsync(text)

        return {
          description: t('Signed payload: {payload}', { payload: signedPayload }),
          status: 'success',
          title: t('Message signed'),
        }
      }}
      title={t('Sign Message')}
    />
  )
}
