import Ionicons from '@expo/vector-icons/Ionicons'
import { useStore } from '@nanostores/react'
import { Button } from 'heroui-native/button'
import { type ComponentProps, type ReactNode, useState } from 'react'
import { Modal, Pressable, ScrollView, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { NETWORK_LABEL } from '@/api/config'
import type { Currency } from '@/api/types'
import { CURRENCIES, CURRENCY_NAME, setCurrency, useCurrency } from '@/features/catalog/money'
import { DentroUiAttribution } from '@/features/dentro/dentro-ui-attribution'
import { DentroUiIconTile, DentroUiLogoBar } from '@/features/dentro/dentro-ui-kit'
import { $needPrefs, $showIntro, finishIntro, finishPrefs } from '@/features/onboarding/onboarding-store'
import { OnboardingUiGecko } from '@/features/onboarding/onboarding-ui-gecko'
import { colors, fonts, radii } from '@/features/shell/theme'
import { type Lang, LANGS, setLang, tk, useLang, useT } from '@/i18n/i18n'

type Slide = {
  key: string
  art: ReactNode
  title: string
  body: string
  points: string[]
  coingecko?: boolean
}

// Copy: Redox feedback on v0.4.0-rc.1 (issue #20). Escrow lines match programa/ + docs/escrow-minimo.md: funds locked in
// the order vault, auto release 24 h after the event, dispute freezes, full refund if a dispute isn't decided in 30 days.
const SLIDES: Slide[] = [
  {
    key: 'dentro',
    art: <DentroUiIconTile icon="ticket-outline" size={112} solid />,
    title: tk('Tickets from people who can’t go'),
    body: tk(
      'Dentro is a marketplace for crypto events: buy a side-event QR or ticket from someone who can’t make it, or sell yours.',
    ),
    points: [
      tk('Luma side events at Breakpoint, Token2049, ETHDenver…'),
      tk('Your QR is saved on the phone and opens offline'),
    ],
  },
  {
    key: 'coingecko',
    art: <OnboardingUiGecko size={112} />,
    title: tk('Pay with any token — powered by CoinGecko'),
    body: tk('CoinGecko values the Solana tokens in your wallet live, and every price shows in your currency.'),
    points: [
      tk('What can pay: see which of your tokens could cover a ticket'),
      tk('Internal metrics may not allow some tokens for payment'),
    ],
    coingecko: true,
  },
  {
    key: 'escrow',
    art: <DentroUiIconTile icon="shield-checkmark-outline" size={112} solid />,
    title: tk('Protected funds along the process'),
    body: tk('This test app runs on Solana {network} with free test USDC: no real money.'),
    points: [
      tk('You pay and the funds are locked in a Solana escrow, not sent to the seller'),
      tk('The seller is paid automatically 24 h after the event'),
      tk('A problem with the ticket? Report it and the funds freeze until Dentro decides'),
      tk('No decision within 30 days: you get a full refund'),
    ],
  },
]

/**
 * First launch: a required currency + language step (issue #16), then three short cards: what Dentro is, pay with any
 * token (CoinGecko), protected funds (escrow). Users who already saw the intro only get the required step once.
 */
export function OnboardingFeature() {
  const intro = useStore($showIntro)
  const needPrefs = useStore($needPrefs)
  const visible = intro || needPrefs
  return (
    <Modal
      animationType="fade"
      onRequestClose={() => {
        if (!needPrefs) finishIntro() // the preferences step can't be skipped
      }}
      statusBarTranslucent
      visible={visible}
    >
      {/* mounted on every opening, so the choices start from the saved currency and language */}
      {visible ? <OnboardingFlow intro={intro} needPrefs={needPrefs} /> : null}
    </Modal>
  )
}

function OnboardingFlow({ intro, needPrefs }: { intro: boolean; needPrefs: boolean }) {
  const t = useT()
  const savedLang = useLang()
  const savedCur = useCurrency()
  // The choice is explicit the first time: nothing is preselected until the user taps.
  const [cur, setCur] = useState<Currency | null>(needPrefs ? null : savedCur)
  const [lang, setLangPick] = useState<Lang | null>(needPrefs ? null : savedLang)
  const [i, setI] = useState(0)
  const insets = useSafeAreaInsets()

  // step 0 = preferences, 1..n = slides (only the preferences when the intro was already seen)
  const steps = intro ? SLIDES.length + 1 : 1
  const last = i === steps - 1
  const onPrefs = i === 0
  const canGo = !onPrefs || (!!cur && !!lang)

  function done() {
    if (needPrefs) return // the preferences step can't be skipped
    finishIntro()
    setI(0)
  }

  function next() {
    if (onPrefs) {
      if (!cur || !lang) return
      setCurrency(cur)
      setLang(lang)
      finishPrefs()
      if (!intro) {
        setI(0)
        return
      }
    }
    if (last) done()
    else setI(i + 1)
  }

  function pickLang(l: Lang) {
    setLangPick(l)
    setLang(l) // the screen switches language right away
  }

  const s = onPrefs ? null : SLIDES[i - 1]

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <View className="flex-row items-center justify-between px-5 pt-2">
        <DentroUiLogoBar height={34} />
        {last || needPrefs ? null : (
          <Pressable accessibilityRole="button" hitSlop={12} onPress={done}>
            <Text className="font-sans text-base font-semibold text-neutral-500 dark:text-neutral-400">
              {t('Skip')}
            </Text>
          </Pressable>
        )}
      </View>
      {s ? (
        <View className="flex-1 justify-center gap-4 px-7">
          <View className="mb-1">{s.art}</View>
          <Title>{t(s.title)}</Title>
          <Text className="font-sans text-center text-base leading-6 text-neutral-600 dark:text-neutral-300">
            {t(s.body, { network: NETWORK_LABEL })}
          </Text>
          <View className="gap-2">
            {s.points.map((p) => (
              <View key={p} className="flex-row items-start gap-2">
                <Ionicons color={colors.ok} name="checkmark-circle" size={18} style={{ marginTop: 1 }} />
                <Text className="font-sans flex-1 text-sm text-neutral-700 dark:text-neutral-300">{t(p)}</Text>
              </View>
            ))}
          </View>
          {s.coingecko ? (
            <View className="items-center">
              <DentroUiAttribution />
            </View>
          ) : null}
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            gap: 14,
            justifyContent: 'center',
            paddingHorizontal: 24,
            paddingVertical: 12,
          }}
          style={{ flex: 1 }}
        >
          <Title>{t('Your currency and language')}</Title>
          <Text className="font-sans text-center text-base leading-6 text-neutral-600 dark:text-neutral-300">
            {t('Choose both to continue. You can change them later in Profile › Settings.')}
          </Text>
          <PrefsPicker cur={cur} lang={lang} onCur={setCur} onLang={pickLang} />
        </ScrollView>
      )}
      <View className="gap-4 px-7 pb-6">
        {steps > 1 ? (
          <View className="flex-row justify-center gap-2">
            {Array.from({ length: steps }, (_, k) => (
              <View
                key={k}
                className={
                  k === i
                    ? 'h-2 w-7 rounded-full bg-neutral-100'
                    : 'h-2 w-2 rounded-full bg-neutral-300 dark:bg-neutral-700'
                }
              />
            ))}
          </View>
        ) : null}
        <Button isDisabled={!canGo} size="lg" onPress={next}>
          {last ? t('Get started') : onPrefs ? t('Continue') : t('Next')}
        </Button>
        <Text className="text-center font-sans text-sm text-neutral-500 dark:text-neutral-400">
          {onPrefs && !canGo
            ? t('Pick a currency and a language')
            : t('Step {n} of {total}', { n: i + 1, total: steps })}
        </Text>
      </View>
    </View>
  )
}

function Title({ children }: { children: ReactNode }) {
  return (
    <Text
      className="text-center text-neutral-900 dark:text-white"
      style={{ fontFamily: fonts.display, fontSize: 28, lineHeight: 33 }}
    >
      {children}
    </Text>
  )
}

/** Currency + language choice, shared by the onboarding and Settings. */
export function PrefsPicker({
  cur,
  lang,
  onCur,
  onLang,
}: {
  cur: Currency | null
  lang: Lang | null
  onCur: (c: Currency) => void
  onLang: (l: Lang) => void
}) {
  const t = useT()
  return (
    <View className="gap-4">
      <View className="gap-2">
        <Text className="font-sans text-sm font-bold text-neutral-700 dark:text-neutral-300">{t('Currency')}</Text>
        <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
          {CURRENCIES.map((c) => (
            <Choice
              key={c}
              icon="cash-outline"
              label={c}
              on={cur === c}
              onPress={() => onCur(c)}
              sub={t(CURRENCY_NAME[c])}
            />
          ))}
        </View>
      </View>
      <View className="gap-2">
        <Text className="font-sans text-sm font-bold text-neutral-700 dark:text-neutral-300">{t('Language')}</Text>
        <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
          {LANGS.map((l) => (
            <Choice
              key={l.id}
              icon="language-outline"
              label={l.label}
              on={lang === l.id}
              onPress={() => onLang(l.id)}
            />
          ))}
        </View>
      </View>
    </View>
  )
}

function Choice({
  icon,
  label,
  on,
  onPress,
  sub,
}: {
  icon: ComponentProps<typeof Ionicons>['name']
  label: string
  on: boolean
  onPress: () => void
  sub?: string
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
      className={on ? undefined : 'border-neutral-300 dark:border-neutral-700'}
      onPress={onPress}
      style={[
        {
          alignItems: 'center',
          borderRadius: radii.md,
          borderWidth: 1,
          flexDirection: 'row',
          gap: 8,
          minHeight: 44,
          minWidth: '47%',
          paddingHorizontal: 14,
          paddingVertical: 6,
        },
        on ? { backgroundColor: 'rgba(167,139,250,0.14)', borderColor: '#5b4ca0' } : null,
      ]}
    >
      <Ionicons color={on ? colors.accSoft : colors.mut} name={on ? 'checkmark-circle' : icon} size={18} />
      <View className="flex-1">
        <Text
          className={on ? undefined : 'text-neutral-800 dark:text-neutral-200'}
          style={[{ fontFamily: fonts.mono, fontSize: 14, fontWeight: '700' }, on ? { color: '#ede9fe' } : null]}
        >
          {label}
        </Text>
        {sub ? (
          <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400" numberOfLines={1}>
            {sub}
          </Text>
        ) : null}
      </View>
    </Pressable>
  )
}
