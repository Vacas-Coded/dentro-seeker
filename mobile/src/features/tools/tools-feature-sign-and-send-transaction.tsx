import {
  useWalletSignAndSendTransaction,
  type UseWalletSignAndSendTransactionProps,
} from '@/features/wallet/data-access/use-wallet-sign-and-send-transaction'
import { ToolsUiActionCard } from '@/features/tools/ui/tools-ui-action-card'
import { useT } from '@/i18n/i18n'

export function ToolsFeatureSignAndSendTransaction(props: UseWalletSignAndSendTransactionProps) {
  const t = useT()
  const { isPending, mutateAsync } = useWalletSignAndSendTransaction(props)

  return (
    <ToolsUiActionCard
      actionLabel={t('Sign and Send Transaction')}
      defaultText="Hello Solana!"
      description={t('Memo tx via wallet')}
      isLoading={isPending}
      onSubmit={async (text) => {
        const signature = await mutateAsync(text)

        return {
          description: t('Signature: {signature}', { signature }),
          status: 'success',
          title: t('Transaction sent'),
        }
      }}
      title={t('Sign and Send Transaction')}
    />
  )
}
