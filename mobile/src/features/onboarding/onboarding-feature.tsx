import Ionicons from '@expo/vector-icons/Ionicons'
import { useStore } from '@nanostores/react'
import { Button } from 'heroui-native/button'
import {
  type ComponentProps,
  type ComponentRef,
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from 'react'
import { Modal, Pressable, ScrollView, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import type { Currency } from '@/api/types'
import { CURRENCIES, CURRENCY_NAME, setCurrency, useCurrency } from '@/features/catalog/money'
import { DentroUiAttribution } from '@/features/dentro/dentro-ui-attribution'
import { DentroUiIconTile, DentroUiLogoBar } from '@/features/dentro/dentro-ui-kit'
import { FeedbackUiButton } from '@/features/feedback/feedback-ui-button'
import { $needPrefs, $showIntro, finishIntro, finishPrefs } from '@/features/onboarding/onboarding-store'
import { OnboardingUiGecko } from '@/features/onboarding/onboarding-ui-gecko'
import { colors, fonts, radii } from '@/features/shell/theme'
import { type Lang, LANGS, setLang, tk, useLang, useT } from '@/i18n/i18n'

type Slide = {
  key: string
  art: ReactNode
  title: string
  /** At most two short lines (Redox feedback 28ea8e7f: say only the essentials). */
  points: string[]
  coingecko?: boolean
}

// Copy: Redox feedback 28ea8e7f (13-Dec) — one headline and at most two short lines per card; cards 2 and 3 reworded by
// Redox on 15-Dec. Escrow lines match programa/ + docs/escrow-minimo.md (funds locked in the order vault until after the
// event; a report freezes them).
const SLIDES: Slide[] = [
  {
    key: 'dentro',
    art: <DentroUiIconTile icon="ticket-outline" size={112} solid />,
    title: tk('Resale tickets'),
    points: [tk('Trade tickets and side-event QRs')],
  },
  {
    key: 'coingecko',
    art: <OnboardingUiGecko size={112} />,
    title: tk('Pay with any token on Dentro, powered by CoinGecko'),
    points: [],
    coingecko: true,
  },
  {
    key: 'escrow',
    art: <DentroUiIconTile icon="shield-checkmark-outline" size={112} solid />,
    title: tk('Your money is protected'),
    points: [tk('Escrow until after the event'), tk('Problem? Report = freeze'), tk('Never share your seed phrase')],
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
  // Android back goes to the previous step (Redox, 15-Dec); on the first step it closes the intro, never the app.
  const back = useRef<() => void>(null)
  return (
    <Modal animationType="fade" onRequestClose={() => back.current?.()} statusBarTranslucent visible={visible}>
      {/* mounted on every opening, so the choices start from the saved currency and language */}
      {visible ? <OnboardingFlow backRef={back} intro={intro} needPrefs={needPrefs} /> : null}
    </Modal>
  )
}

function OnboardingFlow({
  backRef,
  intro,
  needPrefs,
}: {
  backRef: RefObject<(() => void) | null>
  intro: boolean
  needPrefs: boolean
}) {
  const t = useT()
  const savedLang = useLang()
  const savedCur = useCurrency()
  // The choice is explicit the first time: nothing is preselected until the user taps.
  const [cur, setCur] = useState<Currency | null>(needPrefs ? null : savedCur)
  const [lang, setLangPick] = useState<Lang | null>(needPrefs ? null : savedLang)
  const [i, setI] = useState(0)
  const insets = useSafeAreaInsets()
  const root = useRef<ComponentRef<typeof View>>(null)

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

  function back() {
    if (i > 0) setI(i - 1)
    else done() // the preferences step can't be skipped
  }
  useEffect(() => {
    backRef.current = back
  })

  function pickLang(l: Lang) {
    setLangPick(l)
    setLang(l) // the screen switches language right away
  }

  const s = onPrefs ? null : SLIDES[i - 1]

  return (
    <View
      ref={root}
      className="flex-1 bg-background"
      collapsable={false}
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
    >
      <View className="flex-row items-center justify-between px-5 pt-2">
        <DentroUiLogoBar height={34} />
        <View className="flex-row items-center gap-4">
          {last || needPrefs ? null : (
            <Pressable accessibilityRole="button" hitSlop={12} onPress={done}>
              <Text className="font-sans text-base font-semibold text-neutral-500 dark:text-neutral-400">
                {t('Skip')}
              </Text>
            </Pressable>
          )}
          {/* same feedback button as the header of every screen, on every step (Redox feedback v0.6.6) */}
          <FeedbackUiButton screen={`onboarding ${onPrefs ? 'prefs' : (s?.key ?? i)}`} target={root} />
        </View>
      </View>
      {s ? (
        <View className="flex-1 justify-center gap-4 px-7">
          <View className="mb-1">{s.art}</View>
          <Title>{t(s.title)}</Title>
          <View className="items-center gap-1">
            {s.points.map((p) => (
              <Text
                key={p}
                className="font-sans text-center text-base leading-6 text-neutral-600 dark:text-neutral-300"
              >
                {t(p)}
              </Text>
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
          <Title>{t('Currency and language')}</Title>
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
        <View className="flex-row gap-3">
          {i > 0 ? (
            <Button size="lg" variant="outline" onPress={back}>
              {t('Back')}
            </Button>
          ) : null}
          <Button className="flex-1" isDisabled={!canGo} size="lg" onPress={next}>
            {last ? t('Get started') : onPrefs ? t('Continue') : t('Next')}
          </Button>
        </View>
        <Text className="text-center font-sans text-sm text-neutral-500 dark:text-neutral-400">
          {onPrefs && !canGo ? t('Pick both') : t('Step {n} of {total}', { n: i + 1, total: steps })}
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
