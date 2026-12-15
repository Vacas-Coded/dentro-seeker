import Ionicons from '@expo/vector-icons/Ionicons'
import { usePathname } from 'expo-router'
import { type ComponentRef, type RefObject, useState } from 'react'
import { Dimensions, Pressable, type View } from 'react-native'
import { captureRef, captureScreen } from 'react-native-view-shot'

import { $feedback } from '@/features/feedback/feedback-store'
import { colors } from '@/features/shell/theme'
import { useT } from '@/i18n/i18n'

/**
 * Small feedback button, top right of every screen (issue #19). Takes a screenshot of what is on screen first, then
 * opens the feedback sheet (FeedbackFeatureSheet, mounted once in the root layout).
 * Inside a Modal (the onboarding, Redox feedback v0.6.6) pass `target`: on Android a Modal is its own window, so the
 * screenshot is taken of that view instead of the screen, and `screen` names the step (the route is still «/»).
 */
export function FeedbackUiButton({
  screen,
  target,
}: { screen?: string; target?: RefObject<ComponentRef<typeof View> | null> } = {}) {
  const t = useT()
  const pathname = usePathname()
  const [busy, setBusy] = useState(false)

  async function open() {
    if (busy) return
    setBusy(true)
    let shot: string | null = null
    try {
      const { width, height } = Dimensions.get('window')
      const w = Math.min(720, Math.round(width * 2))
      const opts = {
        format: 'jpg',
        height: Math.round((w * height) / width),
        quality: 0.6,
        result: 'base64',
        width: w,
      } as const
      shot = target?.current ? await captureRef(target, opts) : await captureScreen(opts)
    } catch {
      shot = null // no screenshot (e.g. secure screen): the text still goes
    } finally {
      setBusy(false)
    }
    $feedback.set({ id: Date.now(), shot, screen: screen ?? (pathname || '/') })
  }

  return (
    <Pressable
      accessibilityLabel={t('Send feedback')}
      accessibilityRole="button"
      hitSlop={10}
      onPress={() => void open()}
      style={{
        alignItems: 'center',
        backgroundColor: 'rgba(167,139,250,0.12)',
        borderColor: 'rgba(167,139,250,0.3)',
        borderRadius: 999,
        borderWidth: 1,
        height: 30,
        justifyContent: 'center',
        opacity: busy ? 0.5 : 1,
        width: 30,
      }}
    >
      <Ionicons color={colors.accSoft} name="chatbubble-ellipses-outline" size={16} />
    </Pressable>
  )
}
