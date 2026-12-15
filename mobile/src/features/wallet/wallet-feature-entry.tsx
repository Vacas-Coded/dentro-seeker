import { Text } from 'react-native'

import { DentroFeatureFaucet } from '@/features/dentro/dentro-feature-faucet'
import { DentroFeatureRates } from '@/features/dentro/dentro-feature-rates'
import { DentroFeatureSignIn } from '@/features/dentro/dentro-feature-sign-in'
import { DentroUiHero } from '@/features/dentro/dentro-ui-hero'
import { useSession } from '@/features/session/use-session'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { WalletFeatureConnected } from '@/features/wallet/wallet-feature-connected'
import { WalletFeatureTokens } from '@/features/wallet/wallet-feature-tokens'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'
import { useT } from '@/i18n/i18n'

export function WalletFeatureEntry() {
  const t = useT()
  const { wallet, session } = useSession()
  const { account, connect } = wallet

  return (
    <ShellUiPage>
      <DentroUiHero />
      {account ? (
        <>
          <Text selectable className="text-center font-mono text-xs text-neutral-500 dark:text-neutral-400">
            {account.address}
          </Text>
          <DentroFeatureSignIn />
          {session ? <DentroFeatureFaucet /> : null}
          <WalletFeatureTokens address={account.address} />
          <WalletFeatureConnected account={account} wallet={wallet} />
        </>
      ) : (
        <WalletUiConnectButton connect={connect} size="lg">
          {t('Connect wallet')}
        </WalletUiConnectButton>
      )}
      <DentroFeatureRates />
    </ShellUiPage>
  )
}
