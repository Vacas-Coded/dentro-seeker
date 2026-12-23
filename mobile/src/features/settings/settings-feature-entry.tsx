import Constants from 'expo-constants'
import { router } from 'expo-router'
import Ionicons from '@expo/vector-icons/Ionicons'
import { Card } from 'heroui-native/card'
import type { ComponentProps } from 'react'
import { Linking, Pressable, Text, View } from 'react-native'

import { API_NETWORK, SOURCE_URL, SUPPORT_EMAIL } from '@/api/config'
import { explorerUrl } from '@/api/network'
import { useAppHost } from '@/api/host'
import { setCurrency, useCurrency } from '@/features/catalog/money'
import { DentroUiAttribution } from '@/features/dentro/dentro-ui-attribution'
import { PrefsPicker } from '@/features/onboarding/onboarding-feature'
import { reopenIntro } from '@/features/onboarding/onboarding-store'
import { useSession } from '@/features/session/use-session'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { colors } from '@/features/shell/theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { ShellUiThemeSwitcher } from '@/features/shell/ui/shell-ui-theme-switcher'
import { APPROVED_ESCROWS } from '@/features/wallet/util/tx-guard'
import { setLang, useLang, useT } from '@/i18n/i18n'

const ESCROW_PROGRAM = APPROVED_ESCROWS[API_NETWORK]?.[0]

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
  const host = useAppHost()
  const appName = Constants.expoConfig?.name ?? 'Dentro'
  const appVersion = Constants.expoConfig?.version ?? ''
  const open = (url: string) => () => void Linking.openURL(url)

  return (
    <ShellUiPage>
      <Card className="gap-3 p-5">
        <Card.Title className="font-sans text-xl font-bold">{t('Currency and language')}</Card.Title>
        <Card.Description>{t('Live CoinGecko rates')}</Card.Description>
        <PrefsPicker
          cur={cur}
          lang={lang}
          onCur={setCurrency}
          onLang={(l) => {
            if (l === lang) return
            setLang(l)
            // the tabs remount in the new language (app/_layout.tsx): come back to this screen
            setTimeout(() => router.navigate('/profile/settings', { withAnchor: true }), 60)
          }}
        />
      </Card>
      <Card className="px-5 py-2">
        <Row icon="sparkles-outline" label={t('Show the intro again')} onPress={reopenIntro} />
        <Row icon="document-text-outline" label={t('Privacy policy')} onPress={open(`${host.web}/privacy`)} />
        <Row icon="reader-outline" label={t('Terms of service')} onPress={open(`${host.web}/terms`)} />
        <Row icon="logo-github" label={t('Source code')} onPress={open(SOURCE_URL)} />
        {/* the devnet box left Settings (Redox feedback v0.6.6; the header badge stays): its escrow link lives here */}
        {ESCROW_PROGRAM ? (
          <Row
            icon="shield-checkmark-outline"
            label={t('Escrow program')}
            onPress={open(explorerUrl(API_NETWORK, `address/${ESCROW_PROGRAM}`))}
          />
        ) : null}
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
