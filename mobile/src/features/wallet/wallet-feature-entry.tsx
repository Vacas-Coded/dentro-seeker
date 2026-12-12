import { Link } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Text } from 'react-native'

import { DentroFeatureFaucet } from '@/features/dentro/dentro-feature-faucet'
import { DentroFeatureRates } from '@/features/dentro/dentro-feature-rates'
import { DentroFeatureSignIn } from '@/features/dentro/dentro-feature-sign-in'
import { DentroFeatureSignTest } from '@/features/dentro/dentro-feature-sign-test'
import { DentroUiHero } from '@/features/dentro/dentro-ui-hero'
import { useSession } from '@/features/session/use-session'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { WalletFeatureConnected } from '@/features/wallet/wallet-feature-connected'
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
          <Link asChild href={{ pathname: '/pay', params: { need: '25' } }}>
            <Button variant="outline">{t('What can pay · your tokens valued by CoinGecko')}</Button>
          </Link>
          <DentroFeatureSignTest address={account.address} signMessages={wallet.signMessages} />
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
