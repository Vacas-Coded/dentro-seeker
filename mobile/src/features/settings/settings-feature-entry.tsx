import Constants from 'expo-constants'
import Ionicons from '@expo/vector-icons/Ionicons'
import { Card } from 'heroui-native/card'
import type { ComponentProps } from 'react'
import { Linking, Pressable, Text, View } from 'react-native'

import { NETWORK_LABEL, PRIVACY_URL, SOURCE_URL, SUPPORT_EMAIL, TERMS_URL } from '@/api/config'
import { DentroUiAttribution } from '@/features/dentro/dentro-ui-attribution'
import { DentroUiNetworkBadge } from '@/features/dentro/dentro-ui-network-badge'
import { reopenIntro } from '@/features/onboarding/onboarding-store'
import { useSession } from '@/features/session/use-session'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { colors } from '@/features/shell/theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { ShellUiThemeSwitcher } from '@/features/shell/ui/shell-ui-theme-switcher'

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

export function SettingsFeatureEntry() {
  const { address } = useSession()
  const appName = Constants.expoConfig?.name ?? 'Dentro'
  const appVersion = Constants.expoConfig?.version ?? ''
  const open = (url: string) => () => void Linking.openURL(url)

  return (
    <ShellUiPage>
      <Card className="gap-2 p-5">
        <View className="flex-row items-center justify-between">
          <Card.Title className="font-sans text-xl font-bold">Network</Card.Title>
          <DentroUiNetworkBadge />
        </View>
        <Card.Description className="leading-relaxed">
          {`This app runs on Solana ${NETWORK_LABEL}: payments use free test USDC and the escrow program on ${NETWORK_LABEL}. No real money moves. "What can pay" only reads your mainnet balances.`}
        </Card.Description>
        <Text
          className="font-sans text-xs text-neutral-500 underline dark:text-neutral-400"
          onPress={open(`https://explorer.solana.com/address/${ESCROW_PROGRAM}?cluster=devnet`)}
        >
          Escrow program on Solana Explorer
        </Text>
      </Card>
      <Card className="px-5 py-2">
        <Row icon="sparkles-outline" label="Show the intro again" onPress={reopenIntro} />
        <Row icon="document-text-outline" label="Privacy policy" onPress={open(PRIVACY_URL)} />
        <Row icon="reader-outline" label="Terms of service" onPress={open(TERMS_URL)} />
        <Row icon="logo-github" label="Source code" onPress={open(SOURCE_URL)} />
        <Row
          icon="mail-outline"
          label="Contact support"
          onPress={open(
            mail('Dentro for Seeker: help', `App ${appVersion}\nWallet: ${address ?? '(not connected)'}\n\n`),
          )}
        />
        <Row
          danger
          icon="trash-outline"
          label="Delete my account"
          onPress={open(
            mail(
              'Dentro: delete my account',
              `Please delete my Dentro account and data.\nWallet: ${address ?? '(connect your wallet first, or paste its address here)'}\n`,
            ),
          )}
        />
      </Card>
      <ShellUiThemeSwitcher />
      <View className="items-center gap-1 pb-3">
        <DentroUiAttribution />
        <Text className="font-sans text-center text-xs text-muted">{`${appName} for Seeker v${appVersion}`}</Text>
      </View>
    </ShellUiPage>
  )
}
