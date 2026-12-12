import type { Account, SignInOutput, SignInPayload, SolanaClusterId } from '@wallet-ui/react-native-kit'

import { mwaFieldToBase64 } from '@/api/mwa-encoding'
import { ToolsUiActionCard } from '@/features/tools/ui/tools-ui-action-card'
import { useWalletSignIn } from '@/features/wallet/data-access/use-wallet-sign-in'
import { useT } from '@/i18n/i18n'

export function ToolsFeatureSignIn({
  account,
  cluster,
  signIn,
}: {
  account: Account
  cluster: SolanaClusterId
  signIn: (signInPayload: SignInPayload) => Promise<SignInOutput>
}) {
  const t = useT()
  const { isPending, mutateAsync } = useWalletSignIn({ account, cluster, signIn })

  return (
    <ToolsUiActionCard
      actionLabel={t('Sign In')}
      defaultText="We hope you enjoy your stay!"
      description={t('Create and sign a Solana Sign-In payload.')}
      isLoading={isPending}
      onSubmit={async (statement) => {
        const result = await mutateAsync(statement)

        return {
          description: t('Signed in as {address}. Signature: {signature}', {
            address: result.account.address.toString(),
            signature: mwaFieldToBase64(result.signature),
          }),
          status: 'success',
          title: t('Signed in'),
        }
      }}
      title={t('Sign In')}
    />
  )
}
