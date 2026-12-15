import { useIsFocused } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Input } from 'heroui-native/input'
import { useToast } from 'heroui-native/toast'
import { useState } from 'react'
import { Alert, Pressable, ScrollView, Text, View } from 'react-native'

import type { ChatMessage } from '@/api/client'
import type { CatalogEvent } from '@/features/catalog/catalog'
import { errorText } from '@/features/dentro/dentro-errors'
import { DentroUiAvatar, DentroUiCard, DentroUiChip, DentroUiSectionTitle } from '@/features/dentro/dentro-ui-kit'
import { maskLinks } from '@/features/market/chat-filter'
import { chatRoom, useEventChat, useReportMessage, useSendChat } from '@/features/market/market-data-access'
import { ChatUiList, useChatGuard } from '@/features/market/market-ui-chat-list'
import { openDm } from '@/features/profile/profile-messages'
import { useSession } from '@/features/session/use-session'
import { colors } from '@/features/shell/theme'
import { locale, useT } from '@/i18n/i18n'

const MAX = 1000

/** «14:05» today, «Dec 7, 14:05» on other days. */
function when(at: string) {
  const d = new Date(at)
  const time = d.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })
  return d.toDateString() === new Date().toDateString()
    ? time
    : `${d.toLocaleDateString(locale(), { month: 'short', day: 'numeric' })}, ${time}`
}

/**
 * Event chat (dentro-seeker#30): one public room per event and per side event, on sides-app /api/chat.
 * Anyone can read; sending needs the wallet sign-in. Long-press a message to report it (sides-app /api/social
 * report → Dentro moderation hides it); a reported message is hidden on this phone right away.
 */
export function MarketFeatureEventChat({ eventId, event }: { eventId: string; event: CatalogEvent }) {
  const t = useT()
  const { toast } = useToast()
  const focused = useIsFocused()
  const signedIn = !!useSession().session
  const [side, setSide] = useState<string | null>(null)
  const [text, setText] = useState('')
  const [hidden, setHidden] = useState<number[]>([])
  const room = chatRoom(eventId, side)
  const chat = useEventChat(room, focused)
  const send = useSendChat(room)
  const report = useReportMessage()
  const guard = useChatGuard('event-chat')
  const sides = Object.entries(event.sides)
  const messages = (chat.data?.messages ?? []).filter((m) => !m.deleted && !hidden.includes(m.id))

  function submit() {
    const body = text.trim()
    if (!body || send.isPending) return
    if (!signedIn) {
      toast.show({ id: 'event-chat', label: t('Sign in first'), placement: 'bottom' })
      return
    }
    if (!guard.allow(body)) return
    send.mutate(body, {
      onSuccess: () => {
        guard.record(body)
        setText('')
      },
      onError: (e) =>
        toast.show({
          description: errorText(e),
          id: 'event-chat',
          label: t('Not sent'),
          placement: 'bottom',
          variant: 'danger',
        }),
    })
  }

  /** Tap a name (#31): write to that person in a private 1:1 chat. */
  function askDm(m: ChatMessage) {
    if (m.mine || m.kind === 'sides' || !m.author) return
    if (!signedIn) {
      toast.show({ id: 'event-chat', label: t('Sign in first'), placement: 'bottom' })
      return
    }
    const author = m.author
    Alert.alert(t('Message {name}?', { name: author.name }), t('Private chat'), [
      { text: t('Cancel'), style: 'cancel' },
      { text: t('Write'), onPress: () => openDm(author) },
    ])
  }

  function askReport(m: ChatMessage) {
    if (m.mine) return
    if (!signedIn) {
      toast.show({ id: 'event-chat', label: t('Sign in first'), placement: 'bottom' })
      return
    }
    const go = (reason: string) =>
      report.mutate(
        { id: m.id, reason },
        {
          onSuccess: () => {
            setHidden((h) => [...h, m.id])
            toast.show({ id: 'event-chat', label: t('Reported'), placement: 'bottom' })
          },
          onError: (e) =>
            toast.show({
              description: errorText(e),
              id: 'event-chat',
              label: t('Not reported'),
              placement: 'bottom',
              variant: 'danger',
            }),
        },
      )
    Alert.alert(t('Report this message?'), t('Hidden · under review'), [
      { text: t('Cancel'), style: 'cancel' },
      { text: t('Spam or scam'), onPress: () => go('Spam or scam') },
      { text: t('Abusive'), onPress: () => go('Abusive'), style: 'destructive' },
    ])
  }

  return (
    <>
      <DentroUiSectionTitle right={messages.length ? <DentroUiChip label={String(messages.length)} /> : null}>
        {t('Chat')}
      </DentroUiSectionTitle>
      {sides.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {[[null, t('Whole event')] as const, ...sides].map(([id, name]) => {
            const on = side === id
            return (
              <Pressable
                key={id ?? '_event'}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                className={
                  on
                    ? 'rounded-full px-3 py-1.5'
                    : 'rounded-full border border-neutral-300 px-3 py-1.5 dark:border-neutral-700'
                }
                onPress={() => setSide(id)}
                style={on ? { backgroundColor: colors.acc } : undefined}
              >
                <Text
                  className={
                    on ? 'font-sans text-xs font-bold' : 'font-sans text-xs text-neutral-700 dark:text-neutral-300'
                  }
                  numberOfLines={1}
                  style={on ? { color: colors.accInk } : undefined}
                >
                  {name}
                </Text>
              </Pressable>
            )
          })}
        </ScrollView>
      ) : null}
      <DentroUiCard style={{ gap: 10, padding: 14 }}>
        {chat.isLoading ? (
          <Text className="font-sans text-sm text-neutral-500">{t('Loading the chat...')}</Text>
        ) : chat.isError ? (
          <Text className="font-sans text-sm text-neutral-500">{errorText(chat.error)}</Text>
        ) : !messages.length ? (
          <Text className="font-sans text-sm text-neutral-500">{t('No messages')}</Text>
        ) : (
          <ChatUiList
            key={room}
            messages={messages}
            renderItem={(m) => (
              <Pressable
                key={m.id}
                accessibilityHint={m.mine ? undefined : t('Tap: DM · hold: report')}
                className="flex-row gap-2"
                delayLongPress={400}
                onLongPress={() => askReport(m)}
                onPress={() => askDm(m)}
              >
                <DentroUiAvatar seller={m.author} size={26} />
                <View className="flex-1 gap-0.5">
                  <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400" numberOfLines={1}>
                    {`${m.kind === 'sides' ? 'Dentro' : m.mine ? t('You') : m.author?.name || 'Dentro user'} · ${when(m.at)}`}
                  </Text>
                  <Text className="font-sans text-sm text-neutral-900 dark:text-neutral-100">{maskLinks(m.body)}</Text>
                </View>
              </Pressable>
            )}
          />
        )}
        <View className="flex-row items-center gap-2">
          <View className="flex-1">
            <Input
              maxLength={MAX}
              onChangeText={setText}
              onSubmitEditing={submit}
              placeholder={signedIn ? t('Write') : t('Sign in to write')}
              returnKeyType="send"
              value={text}
            />
          </View>
          <Button isDisabled={!text.trim() || send.isPending} size="sm" onPress={submit}>
            {send.isPending ? t('Sending...') : t('Send')}
          </Button>
        </View>
        <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">
          {t('Public · never share seeds')}
        </Text>
      </DentroUiCard>
    </>
  )
}
