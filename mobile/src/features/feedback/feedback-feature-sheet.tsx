import Ionicons from '@expo/vector-icons/Ionicons'
import { useStore } from '@nanostores/react'
import Constants from 'expo-constants'
import { Button } from 'heroui-native/button'
import { Input } from 'heroui-native/input'
import { useState } from 'react'
import {
  Dimensions,
  Image,
  KeyboardAvoidingView,
  Modal,
  PixelRatio,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { api } from '@/api/client'
import type { FeedbackBody } from '@/api/types'
import { errorText } from '@/features/dentro/dentro-errors'
import { $feedback, type FeedbackDraft } from '@/features/feedback/feedback-store'
import { useSession } from '@/features/session/use-session'
import { colors, fonts, radii } from '@/features/shell/theme'
import { ToolsUiStatusAlert } from '@/features/tools/ui/tools-ui-status-alert'
import { useLang, useT } from '@/i18n/i18n'

type Kind = 'bug' | 'idea'

/**
 * Feedback sheet (issue #19): screenshot + text, sent to the same endpoint as the web's Feedback button
 * (POST /api/feedback, api/_feedback.js), so it lands with the web feedback (table "feedback" + Telegram job).
 * Signed in: sent with the wallet session (dw1 bearer) and shows as that account; signed out: as a visitor.
 */
export function FeedbackFeatureSheet() {
  const draft = useStore($feedback)
  return (
    <Modal
      animationType="slide"
      onRequestClose={() => $feedback.set(null)}
      statusBarTranslucent
      transparent
      visible={!!draft}
    >
      {draft ? <FeedbackForm key={draft.id} draft={draft} /> : null}
    </Modal>
  )
}

/** One feedback (fresh state for every tap on the button). */
function FeedbackForm({ draft }: { draft: FeedbackDraft }) {
  const t = useT()
  const lang = useLang()
  const { session, address } = useSession()
  const insets = useSafeAreaInsets()
  const [text, setText] = useState('')
  const [kind, setKind] = useState<Kind>('bug')
  const [withShot, setWithShot] = useState(!!draft.shot)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  function close() {
    if (!busy) $feedback.set(null)
  }

  async function send() {
    setBusy(true)
    setError(null)
    const { width, height } = Dimensions.get('window')
    const version = `${Constants.expoConfig?.version ?? '?'} (${Constants.expoConfig?.android?.versionCode ?? '?'})`
    const body: FeedbackBody = {
      text: text.trim(),
      kind,
      screen: `Seeker app · ${draft.screen}`.slice(0, 120),
      device: {
        ua: `Dentro for Seeker ${version} · ${Platform.OS} ${String(Platform.Version)}`,
        w: Math.round(width),
        h: Math.round(height),
        dpr: PixelRatio.get(),
        touch: true,
        lang,
        tz: Intl.DateTimeFormat().resolvedOptions().timeZone || '',
      },
      meta: {
        version: `seeker ${version}`,
        account: session?.display_name || (address ? `${address.slice(0, 4)}…${address.slice(-4)}` : ''),
        errors: [],
      },
      client_at: new Date().toISOString(),
    }
    if (withShot && draft.shot) body.image = `data:image/jpeg;base64,${draft.shot}`
    try {
      await api.feedback(body)
      setSent(true)
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  const { height } = Dimensions.get('window')

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <Pressable accessibilityLabel={t('Close')} onPress={close} style={{ backgroundColor: '#00000099', flex: 1 }} />
      <View
        className="bg-background"
        style={{
          borderColor: colors.bd,
          borderTopLeftRadius: radii.xl,
          borderTopRightRadius: radii.xl,
          borderWidth: 1,
          maxHeight: height * 0.85,
          paddingBottom: insets.bottom + 12,
        }}
      >
        <ScrollView contentContainerStyle={{ gap: 14, padding: 20 }} keyboardShouldPersistTaps="handled">
          <View className="flex-row items-center justify-between">
            <Text className="text-neutral-900 dark:text-white" style={{ fontFamily: fonts.display, fontSize: 24 }}>
              {t('Send feedback')}
            </Text>
            <Pressable accessibilityLabel={t('Close')} accessibilityRole="button" hitSlop={12} onPress={close}>
              <Ionicons color={colors.mut} name="close" size={24} />
            </Pressable>
          </View>
          {sent ? (
            <>
              <ToolsUiStatusAlert
                description={t('It reached the Dentro team with your screenshot. Thank you!')}
                status="success"
                title={t('Feedback sent')}
              />
              <Button onPress={close}>{t('Done')}</Button>
            </>
          ) : (
            <>
              <Text className="font-sans text-sm text-neutral-600 dark:text-neutral-300">
                {t('Tell us what went wrong or what could be better. The Dentro team reads every message.')}
              </Text>
              <View className="flex-row gap-2">
                {(['bug', 'idea'] as const).map((k) => (
                  <Pressable
                    key={k}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: kind === k }}
                    className={kind === k ? undefined : 'border-neutral-300 dark:border-neutral-700'}
                    onPress={() => setKind(k)}
                    style={[
                      {
                        alignItems: 'center',
                        borderRadius: radii.pill,
                        borderWidth: 1,
                        flexDirection: 'row',
                        gap: 6,
                        paddingHorizontal: 14,
                        paddingVertical: 7,
                      },
                      kind === k ? { backgroundColor: 'rgba(167,139,250,0.14)', borderColor: '#5b4ca0' } : null,
                    ]}
                  >
                    <Ionicons
                      color={kind === k ? colors.accSoft : colors.mut}
                      name={k === 'bug' ? 'bug-outline' : 'bulb-outline'}
                      size={15}
                    />
                    <Text
                      className={kind === k ? undefined : 'text-neutral-700 dark:text-neutral-300'}
                      style={[
                        { fontFamily: fonts.body, fontSize: 13, fontWeight: '600' },
                        kind === k ? { color: '#ede9fe' } : null,
                      ]}
                    >
                      {k === 'bug' ? t('Something is wrong') : t('Idea')}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <Input
                multiline
                numberOfLines={4}
                maxLength={2000}
                onChangeText={setText}
                placeholder={t('What happened?')}
                style={{ minHeight: 96, textAlignVertical: 'top' }}
                value={text}
              />
              {draft.shot ? (
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: withShot }}
                  className="flex-row items-center gap-3"
                  onPress={() => setWithShot(!withShot)}
                >
                  <Image
                    source={{ uri: `data:image/jpeg;base64,${draft.shot}` }}
                    style={{
                      borderColor: colors.bd2,
                      borderRadius: 8,
                      borderWidth: 1,
                      height: 96,
                      opacity: withShot ? 1 : 0.35,
                      width: 54,
                    }}
                  />
                  <Ionicons
                    color={withShot ? colors.accSoft : colors.mut}
                    name={withShot ? 'checkbox' : 'square-outline'}
                    size={22}
                  />
                  <Text className="font-sans flex-1 text-sm text-neutral-700 dark:text-neutral-300">
                    {t('Include a screenshot of this screen')}
                  </Text>
                </Pressable>
              ) : (
                <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">
                  {t('No screenshot could be taken of this screen: your text still goes.')}
                </Text>
              )}
              <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">
                {session
                  ? t('Sent as your Dentro account, with the app version and the screen you were on.')
                  : t('Sent without an account, with the app version and the screen you were on.')}
              </Text>
              {error ? <ToolsUiStatusAlert description={error} status="danger" title={t('Not sent')} /> : null}
              <Button isDisabled={busy || text.trim().length < 2} onPress={() => void send()}>
                {busy ? t('Sending…') : t('Send')}
              </Button>
            </>
          )}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  )
}
