import Constants from 'expo-constants'
import { router } from 'expo-router'
import Ionicons from '@expo/vector-icons/Ionicons'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import type { ComponentProps } from 'react'
import { Linking, Pressable, Text, View } from 'react-native'

import { NETWORK_LABEL, SOURCE_URL, SUPPORT_EMAIL } from '@/api/config'
import { useAppHost } from '@/api/host'
import { setCurrency, useCurrency } from '@/features/catalog/money'
import { DentroUiAttribution } from '@/features/dentro/dentro-ui-attribution'
import { DentroUiNetworkBadge } from '@/features/dentro/dentro-ui-network-badge'
import { PrefsPicker } from '@/features/onboarding/onboarding-feature'
import { reopenIntro } from '@/features/onboarding/onboarding-store'
import { useSession } from '@/features/session/use-session'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { colors } from '@/features/shell/theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { ShellUiThemeSwitcher } from '@/features/shell/ui/shell-ui-theme-switcher'
import { setWalletCompat, useWalletCompat } from '@/features/wallet/data-access/wallet-identity'
import { setLang, useLang, useT } from '@/i18n/i18n'

const ESCROW_PROGRAM = '3cUVpJ7ArvAA6EuaLeT3mbeZcbrxecopTNFwykHZXrZH'

function Row({
  icon,
  label,
  onPress,
  danger,
}: {
  icon: ComponentProps<typeof Ionicons>['name']
  label: string
  onPress: () => void
  danger?: boolean
}) {
  const { tintColor } = useTheme()
  return (
    <Pressable accessibilityRole="button" className="flex-row items-center gap-3 py-3" onPress={onPress}>
      <View
        style={{
          alignItems: 'center',
          backgroundColor: danger ? 'rgba(248,113,113,0.1)' : 'rgba(167,139,250,0.12)',
          borderRadius: 10,
          height: 34,
          justifyContent: 'center',
          width: 34,
        }}
      >
        <Ionicons color={danger ? colors.neg : tintColor} name={icon} size={18} />
      </View>
      <Text
        className={`font-sans flex-1 text-base ${danger ? 'text-red-600 dark:text-red-400' : 'text-neutral-900 dark:text-white'}`}
      >
        {label}
      </Text>
      <Ionicons color={colors.mut} name="chevron-forward" size={16} />
    </Pressable>
  )
}

const mail = (subject: string, body: string) =>
  `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`

/** Settings, a sub-screen of Profile (issue #15). */
export function SettingsFeatureEntry() {
  const t = useT()
  const lang = useLang()
  const cur = useCurrency()
  const { address } = useSession()
  const compat = useWalletCompat()
  const host = useAppHost()
  const appName = Constants.expoConfig?.name ?? 'Dentro'
  const appVersion = Constants.expoConfig?.version ?? ''
  const open = (url: string) => () => void Linking.openURL(url)

  return (
    <ShellUiPage>
      <Card className="gap-3 p-5">
        <Card.Title className="font-sans text-xl font-bold">{t('Currency and language')}</Card.Title>
        <Card.Description>{t('Prices show in this currency, converted with live CoinGecko rates.')}</Card.Description>
        <PrefsPicker
          cur={cur}
          lang={lang}
          onCur={setCurrency}
          onLang={(l) => {
            if (l === lang) return
            setLang(l)
            // the tabs remount in the new language (app/_layout.tsx): come back to this screen
            setTimeout(() => router.navigate('/profile/settings'), 60)
          }}
        />
      </Card>
      <Card className="gap-2 p-5">
        <View className="flex-row items-center justify-between">
          <Card.Title className="font-sans text-xl font-bold">{t('Solana network')}</Card.Title>
          <DentroUiNetworkBadge />
        </View>
        <Card.Description className="leading-relaxed">
          {t(
            'This app runs on Solana {network}: payments use free test USDC and the escrow program on {network}. No real money moves. "What can pay" only reads your mainnet balances.',
            { network: NETWORK_LABEL },
          )}
        </Card.Description>
        <Text
          className="font-sans text-xs text-neutral-500 underline dark:text-neutral-400"
          onPress={open(`https://explorer.solana.com/address/${ESCROW_PROGRAM}?cluster=devnet`)}
        >
          {t('Escrow program on Solana Explorer')}
        </Text>
      </Card>
      <Card className="gap-2 p-5">
        <Card.Title className="font-sans text-xl font-bold">{t('Wallet compatibility mode')}</Card.Title>
        <Card.Description className="leading-relaxed">
          {/* Redox feedback ae768e98: Seed Vault still blocks with it on, so no promise that it fixes that. 14-Dec: on the
              own domain (api/host.ts) the standard identity is the one to use; compatibility is only for a wallet that refuses. */}
          {host.own
            ? compat
              ? t(
                  'On: your wallet sees Dentro without the web address. Turn it off to use the normal identity ({domain}); some wallets may warn that the app is not verified.',
                  { domain: host.domain },
                )
              : t(
                  'Off. Your wallet sees Dentro with its own web address ({domain}). Turn it on only if a wallet refuses to connect.',
                  { domain: host.domain },
                )
            : compat
              ? t(
                  'On: your wallet sees Dentro without the web address. It may help with some wallets; Seed Vault Wallet still blocks payments from the test address. Some wallets may warn that the app is not verified.',
                )
              : t(
                  'Off. Sends your wallet the app name without the web address. It may help with some wallets; it does not stop Seed Vault Wallet\'s "Scam site detected" block.',
                )}
        </Card.Description>
        <Button size="sm" variant="outline" onPress={() => setWalletCompat(!compat)}>
          {compat ? t('Turn off') : t('Turn on')}
        </Button>
      </Card>
      <Card className="px-5 py-2">
        <Row icon="sparkles-outline" label={t('Show the intro again')} onPress={reopenIntro} />
        <Row icon="document-text-outline" label={t('Privacy policy')} onPress={open(`${host.web}/privacy`)} />
        <Row icon="reader-outline" label={t('Terms of service')} onPress={open(`${host.web}/terms`)} />
        <Row icon="logo-github" label={t('Source code')} onPress={open(SOURCE_URL)} />
        <Row
          icon="mail-outline"
          label={t('Contact support')}
          onPress={open(
            mail(
              t('Dentro for Seeker: help'),
              `App ${appVersion}\n${t('Wallet')}: ${address ?? t('(not connected)')}\n\n`,
            ),
          )}
        />
        <Row
          danger
          icon="trash-outline"
          label={t('Delete my account')}
          onPress={open(
            mail(
              t('Dentro: delete my account'),
              `${t('Please delete my Dentro account and data.')}\n${t('Wallet')}: ${address ?? t('(connect your wallet first, or paste its address here)')}\n`,
            ),
          )}
        />
      </Card>
      <ShellUiThemeSwitcher />
      <View className="items-center gap-1 pb-3">
        <DentroUiAttribution />
        <Text className="font-sans text-center text-xs text-muted">
          {t('{app} for Seeker v{version}', { app: appName, version: appVersion })}
        </Text>
      </View>
    </ShellUiPage>
  )
}
