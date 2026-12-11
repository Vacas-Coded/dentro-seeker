import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { Text } from 'react-native'

import { DentroFeatureRates } from '@/features/dentro/dentro-feature-rates'
import { DentroFeatureSignIn } from '@/features/dentro/dentro-feature-sign-in'
import { DentroFeatureSignTest } from '@/features/dentro/dentro-feature-sign-test'
import { DentroUiHero } from '@/features/dentro/dentro-ui-hero'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { WalletFeatureConnected } from '@/features/wallet/wallet-feature-connected'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'

export function WalletFeatureEntry() {
  const wallet = useMobileWallet()
  const { account, connect } = wallet

  return (
    <ShellUiPage>
      <DentroUiHero />
      {account ? (
        <>
          <Text selectable className="text-center font-mono text-xs text-neutral-500 dark:text-neutral-400">
            {account.address}
          </Text>
          <DentroFeatureSignTest address={account.address} signMessages={wallet.signMessages} />
          <DentroFeatureSignIn signIn={wallet.signIn} />
          <WalletFeatureConnected account={account} wallet={wallet} />
        </>
      ) : (
        <WalletUiConnectButton connect={connect} size="lg">
          Connect wallet
        </WalletUiConnectButton>
      )}
      <DentroFeatureRates />
    </ShellUiPage>
  )
}
