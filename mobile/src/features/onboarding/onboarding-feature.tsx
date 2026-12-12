import Ionicons from '@expo/vector-icons/Ionicons'
import { useStore } from '@nanostores/react'
import { Button } from 'heroui-native/button'
import { type ComponentProps, useState } from 'react'
import { Modal, Pressable, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { NETWORK_LABEL } from '@/api/config'
import { DentroUiAttribution } from '@/features/dentro/dentro-ui-attribution'
import { $showIntro, finishIntro } from '@/features/onboarding/onboarding-store'

type Slide = {
  icon: ComponentProps<typeof Ionicons>['name']
  title: string
  body: string
  points: string[]
  coingecko?: boolean
}

const SLIDES: Slide[] = [
  {
    icon: 'ticket-outline',
    title: 'Tickets from people who can’t go',
    body: 'Dentro is a marketplace for crypto events: buy a side-event QR or ticket from someone who can’t make it, or sell yours.',
    points: [
      'Luma side events at Breakpoint, Token2049, ETHDenver…',
      'Your QR is saved on the phone and opens offline',
    ],
  },
  {
    icon: 'stats-chart-outline',
    title: 'Prices you understand, by CoinGecko',
    body: 'Every price shows in your currency (USD, EUR, GBP, AED) with live CoinGecko rates.',
    points: [
      'What can pay: your Solana tokens valued by CoinGecko',
      'Price, 24 h change and liquidity decide which tokens could pay, and why not',
    ],
    coingecko: true,
  },
  {
    icon: 'shield-checkmark-outline',
    title: 'Your money waits in escrow',
    body: 'You pay into a Solana escrow. The seller is paid 24 h after the event, unless you report a problem: that freezes the payment.',
    points: [
      'You approve every payment in your own wallet',
      `This test app runs on Solana ${NETWORK_LABEL} with free test USDC: no real money`,
    ],
  },
]

/** Three short cards on first launch: what Dentro is, CoinGecko prices / what can pay, escrow safety. */
export function OnboardingFeature() {
  const visible = useStore($showIntro)
  const [i, setI] = useState(0)
  const s = SLIDES[i]
  const last = i === SLIDES.length - 1
  const insets = useSafeAreaInsets()

  function done() {
    finishIntro()
    setI(0)
  }

  return (
    <Modal animationType="fade" onRequestClose={done} statusBarTranslucent visible={visible}>
      <View className="flex-1 bg-white dark:bg-black" style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
        <View className="flex-row items-center justify-between px-5 pt-2">
          <Text className="text-lg font-extrabold text-neutral-900 dark:text-white">Dentro</Text>
          {last ? null : (
            <Pressable accessibilityRole="button" hitSlop={12} onPress={done}>
              <Text className="text-base text-neutral-500">Skip</Text>
            </Pressable>
          )}
        </View>
        <View className="flex-1 justify-center gap-5 px-7">
          <View className="h-24 w-24 items-center justify-center self-center rounded-3xl bg-[#8B93F8]/15">
            <Ionicons color="#8B93F8" name={s.icon} size={52} />
          </View>
          <Text className="text-center text-3xl font-extrabold text-neutral-900 dark:text-white">{s.title}</Text>
          <Text className="text-center text-base leading-6 text-neutral-600 dark:text-neutral-300">{s.body}</Text>
          <View className="gap-2">
            {s.points.map((p) => (
              <View key={p} className="flex-row items-start gap-2">
                <Ionicons color="#22C55E" name="checkmark-circle" size={18} style={{ marginTop: 1 }} />
                <Text className="flex-1 text-sm text-neutral-700 dark:text-neutral-300">{p}</Text>
              </View>
            ))}
          </View>
          {s.coingecko ? (
            <View className="items-center">
              <DentroUiAttribution />
            </View>
          ) : null}
        </View>
        <View className="gap-4 px-7 pb-6">
          <View className="flex-row justify-center gap-2">
            {SLIDES.map((x, k) => (
              <View
                key={x.title}
                className={
                  k === i
                    ? 'h-2 w-6 rounded-full bg-[#8B93F8]'
                    : 'h-2 w-2 rounded-full bg-neutral-300 dark:bg-neutral-700'
                }
              />
            ))}
          </View>
          <Button size="lg" onPress={() => (last ? done() : setI(i + 1))}>
            {last ? 'Get started' : 'Next'}
          </Button>
        </View>
      </View>
    </Modal>
  )
}
