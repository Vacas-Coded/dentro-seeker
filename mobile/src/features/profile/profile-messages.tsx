import { router, useIsFocused } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Input } from 'heroui-native/input'
import { useToast } from 'heroui-native/toast'
import { useState } from 'react'
import { Alert, Pressable, Text, View } from 'react-native'

import { ApiError, type ChatMessage } from '@/api/client'
import { errorText } from '@/features/dentro/dentro-errors'
import { DentroUiAvatar, DentroUiCard } from '@/features/dentro/dentro-ui-kit'
import {
  useDmRoom,
  useDmRooms,
  useEventChat,
  useReportMessage,
  useSendChat,
} from '@/features/market/market-data-access'
import { SessionUiGate } from '@/features/session/session-ui-gate'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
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

/** Older servers don't know 1:1 rooms yet (sides-app#616): say so instead of a raw error. */
function notYet(e: unknown) {
  return e instanceof ApiError && (e.code === 'bad_room' || e.code === 'bad_peer' || e.status === 400)
}

/** Opens the 1:1 chat with someone (from the event chat, a seller, …). */
export function openDm(peer: { id: string; name?: string | null }) {
  router.push({ pathname: '/profile/dm/[peer]', params: { peer: peer.id, name: peer.name ?? '' } })
}

/** Profile › Messages (#31, MVP): your 1:1 chats with other people on Dentro, newest first. */
export function ProfileMessagesFeature() {
  const t = useT()
  return (
    <ShellUiPage>
      <SessionUiGate why={t('Sign in with your wallet to chat with other people on Dentro.')}>
        <ProfileMessagesList />
      </SessionUiGate>
    </ShellUiPage>
  )
}

function ProfileMessagesList() {
  const t = useT()
  const focused = useIsFocused()
  const rooms = useDmRooms(focused)
  const list = rooms.data ?? []
  return (
    <DentroUiCard style={{ gap: 12, padding: 14 }}>
      {rooms.isLoading ? (
        <Text className="font-sans text-sm text-neutral-500">{t('Loading your messages...')}</Text>
      ) : rooms.isError ? (
        <Text className="font-sans text-sm text-neutral-500">{errorText(rooms.error)}</Text>
      ) : !list.length ? (
        <Text className="font-sans text-sm text-neutral-500">
          {t('No messages yet. Tap a name in an event chat to write to that person.')}
        </Text>
      ) : (
        list.map((r) => (
          <Pressable
            key={r.room}
            accessibilityRole="button"
            className="flex-row items-center gap-3"
            onPress={() => r.peer && openDm(r.peer)}
          >
            <DentroUiAvatar seller={r.peer ?? null} size={32} />
            <View className="flex-1 gap-0.5">
              <Text className="font-sans text-sm font-bold text-neutral-900 dark:text-white" numberOfLines={1}>
                {r.peer?.name || 'Dentro user'}
              </Text>
              <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400" numberOfLines={1}>
                {`${r.last.mine ? `${t('You')}: ` : ''}${r.last.body} · ${when(r.last.at)}`}
              </Text>
            </View>
          </Pressable>
        ))
      )}
      <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">
        {t('Private: only the two of you can read it. Never share seed phrases or pay outside Dentro.')}
      </Text>
    </DentroUiCard>
  )
}

/** One 1:1 chat (#31). Same rules as the event chat: wallet sign-in to write, long-press to report. */
export function ProfileDmFeature({ peer, name }: { peer: string; name?: string }) {
  const t = useT()
  return (
    <ShellUiPage>
      <SessionUiGate why={t('Sign in with your wallet to chat with other people on Dentro.')}>
        <ProfileDmChat name={name} peer={peer} />
      </SessionUiGate>
    </ShellUiPage>
  )
}

function ProfileDmChat({ peer, name }: { peer: string; name?: string }) {
  const t = useT()
  const { toast } = useToast()
  const focused = useIsFocused()
  const dm = useDmRoom(peer, true)
  const room = dm.data?.room ?? ''
  const chat = useEventChat(room, focused && !!room)
  const send = useSendChat(room)
  const report = useReportMessage()
  const [text, setText] = useState('')
  const [hidden, setHidden] = useState<number[]>([])
  const who = dm.data?.peer.name || name || 'Dentro user'
  const messages = (chat.data?.messages ?? []).filter((m) => !m.deleted && !hidden.includes(m.id))

  function submit() {
    const body = text.trim()
    if (!body || !room || send.isPending) return
    send.mutate(body, {
      onSuccess: () => setText(''),
      onError: (e) =>
        toast.show({
          description: errorText(e),
          id: 'dm-chat',
          label: t("Couldn't send your message"),
          placement: 'bottom',
          variant: 'danger',
        }),
    })
  }

  function askReport(m: ChatMessage) {
    if (m.mine) return
    const go = (reason: string) =>
      report.mutate(
        { id: m.id, reason },
        {
          onSuccess: () => {
            setHidden((h) => [...h, m.id])
            toast.show({ id: 'dm-chat', label: t('Reported · Dentro will review it'), placement: 'bottom' })
          },
          onError: (e) =>
            toast.show({
              description: errorText(e),
              id: 'dm-chat',
              label: t("Couldn't report it"),
              placement: 'bottom',
              variant: 'danger',
            }),
        },
      )
    Alert.alert(t('Report this message?'), t('Dentro moderation will review it. It disappears from your chat now.'), [
      { text: t('Cancel'), style: 'cancel' },
      { text: t('Spam or scam'), onPress: () => go('Spam or scam') },
      { text: t('Abusive'), onPress: () => go('Abusive'), style: 'destructive' },
    ])
  }

  if (dm.isError) {
    return (
      <DentroUiCard style={{ padding: 14 }}>
        <Text className="font-sans text-sm text-neutral-500">
          {notYet(dm.error) ? t('Chats with friends are not on this server yet.') : errorText(dm.error)}
        </Text>
      </DentroUiCard>
    )
  }

  return (
    <DentroUiCard style={{ gap: 10, padding: 14 }}>
      <View className="flex-row items-center gap-3">
        <DentroUiAvatar seller={{ id: peer, name: who }} size={32} />
        <Text className="flex-1 font-sans text-base font-bold text-neutral-900 dark:text-white" numberOfLines={1}>
          {who}
        </Text>
      </View>
      {dm.isLoading || chat.isLoading ? (
        <Text className="font-sans text-sm text-neutral-500">{t('Loading the chat...')}</Text>
      ) : chat.isError ? (
        <Text className="font-sans text-sm text-neutral-500">
          {notYet(chat.error) ? t('Chats with friends are not on this server yet.') : errorText(chat.error)}
        </Text>
      ) : !messages.length ? (
        <Text className="font-sans text-sm text-neutral-500">{t('No messages yet · say hi')}</Text>
      ) : (
        messages.map((m) => (
          <Pressable
            key={m.id}
            accessibilityHint={m.mine ? undefined : t('Long-press to report')}
            className="flex-row gap-2"
            delayLongPress={400}
            onLongPress={() => askReport(m)}
          >
            <DentroUiAvatar seller={m.author} size={26} />
            <View className="flex-1 gap-0.5">
              <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400" numberOfLines={1}>
                {`${m.kind === 'sides' ? 'Dentro' : m.mine ? t('You') : m.author?.name || 'Dentro user'} · ${when(m.at)}`}
              </Text>
              <Text className="font-sans text-sm text-neutral-900 dark:text-neutral-100">{m.body}</Text>
            </View>
          </Pressable>
        ))
      )}
      <View className="flex-row items-center gap-2">
        <View className="flex-1">
          <Input
            maxLength={MAX}
            onChangeText={setText}
            onSubmitEditing={submit}
            placeholder={t('Write to {name}', { name: who })}
            returnKeyType="send"
            value={text}
          />
        </View>
        <Button isDisabled={!text.trim() || !room || send.isPending} size="sm" onPress={submit}>
          {send.isPending ? t('Sending...') : t('Send')}
        </Button>
      </View>
      <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">
        {t('Private: only the two of you can read it. Never share seed phrases or pay outside Dentro.')}
      </Text>
    </DentroUiCard>
  )
}
