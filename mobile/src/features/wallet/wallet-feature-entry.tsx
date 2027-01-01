import { Text } from 'react-native'

import { IS_MAINNET } from '@/api/config'
import { DentroFeatureFaucet } from '@/features/dentro/dentro-feature-faucet'
import { DentroFeatureRates } from '@/features/dentro/dentro-feature-rates'
import { DentroFeatureSignIn } from '@/features/dentro/dentro-feature-sign-in'
import { DentroUiHero } from '@/features/dentro/dentro-ui-hero'
import { EXAMPLE_ADDRESS } from '@/features/pay/pay-estimate'
import { useSession } from '@/features/session/use-session'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { WalletFeatureConnected } from '@/features/wallet/wallet-feature-connected'
import { WalletFeatureTokens } from '@/features/wallet/wallet-feature-tokens'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'
import { useT } from '@/i18n/i18n'

// `example`: deep link dentro:///profile/wallet?example=1 shows the valid tokens of the example wallet (store screenshots).
export function WalletFeatureEntry({ example = false }: { example?: boolean }) {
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
          {session && !IS_MAINNET ? <DentroFeatureFaucet /> : null}
          <WalletFeatureTokens address={account.address} />
          <WalletFeatureConnected account={account} wallet={wallet} />
        </>
      ) : (
        <WalletUiConnectButton connect={connect} size="lg">
          {t('Connect wallet')}
        </WalletUiConnectButton>
      )}
      {!account && example ? <WalletFeatureTokens address={EXAMPLE_ADDRESS} example /> : null}
      <DentroFeatureRates />
    </ShellUiPage>
  )
}
