import { router, useIsFocused } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Input } from 'heroui-native/input'
import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'

import { ApiError, type ChatMessage } from '@/api/client'
import { errorText } from '@/features/dentro/dentro-errors'
import { DentroUiAvatar, DentroUiCard } from '@/features/dentro/dentro-ui-kit'
import { blockableAuthor, isBlocked, visibleMessages } from '@/features/market/chat-blocks'
import { unblockPerson, useBlocked } from '@/features/market/chat-blocks-store'
import { MAX_LEN, maskLinks } from '@/features/market/chat-filter'
import { useDmRoom, useDmRooms, useEventChat, useSendChat } from '@/features/market/market-data-access'
import { ChatUiList, ChatUiPrivacyNote, useChatGuard } from '@/features/market/market-ui-chat-list'
import { useModeration } from '@/features/market/market-ui-report'
import { SessionUiGate } from '@/features/session/session-ui-gate'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { locale, useT } from '@/i18n/i18n'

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
  router.push({ pathname: '/chats/dm/[peer]', params: { peer: peer.id, name: peer.name ?? '' } }, { withAnchor: true })
}

/** Chats tab (#31, feedback bca2474b): your 1:1 chats (sellers #46, friends) with other people on Dentro, newest first. */
export function ProfileMessagesFeature() {
  const t = useT()
  return (
    <ShellUiPage>
      <SessionUiGate why={t('Sign in to chat')}>
        <ProfileMessagesList />
      </SessionUiGate>
    </ShellUiPage>
  )
}

function ProfileMessagesList() {
  const t = useT()
  const focused = useIsFocused()
  const rooms = useDmRooms(focused)
  const blocked = useBlocked()
  const list = (rooms.data ?? []).filter((r) => !isBlocked(blocked, r.peer?.id))
  return (
    <DentroUiCard style={{ gap: 12, padding: 14 }}>
      <ChatUiPrivacyNote scope="private" />
      {rooms.isLoading ? (
        <Text className="font-sans text-sm text-neutral-500">{t('Loading your messages...')}</Text>
      ) : rooms.isError ? (
        <Text className="font-sans text-sm text-neutral-500">{errorText(rooms.error)}</Text>
      ) : !list.length ? (
        <Text className="font-sans text-sm text-neutral-500">{t('No messages')}</Text>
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
                {`${r.last.mine ? `${t('You')}: ` : ''}${maskLinks(r.last.body)} · ${when(r.last.at)}`}
              </Text>
            </View>
          </Pressable>
        ))
      )}
      {blocked.length ? (
        <View className="gap-2 border-t border-neutral-200 pt-3 dark:border-neutral-800">
          <Text className="font-sans text-xs font-bold text-neutral-500 dark:text-neutral-400">
            {t('Blocked · {n}', { n: blocked.length })}
          </Text>
          {blocked.map((p) => (
            <View key={p.id} className="flex-row items-center gap-3">
              <Text className="flex-1 font-sans text-sm text-neutral-700 dark:text-neutral-300" numberOfLines={1}>
                {p.name || t('Dentro user')}
              </Text>
              <Button size="sm" variant="ghost" onPress={() => unblockPerson(p.id)}>
                {t('Unblock')}
              </Button>
            </View>
          ))}
        </View>
      ) : null}
    </DentroUiCard>
  )
}

/** One 1:1 chat (#31). Same rules as the event chat: wallet sign-in to write, long-press to block or report. */
export function ProfileDmFeature({ peer, name }: { peer: string; name?: string }) {
  const t = useT()
  return (
    <ShellUiPage>
      <SessionUiGate why={t('Sign in to chat')}>
        <ProfileDmChat name={name} peer={peer} />
      </SessionUiGate>
    </ShellUiPage>
  )
}

function ProfileDmChat({ peer, name }: { peer: string; name?: string }) {
  const t = useT()
  const focused = useIsFocused()
  const blocked = useBlocked()
  const hiding = isBlocked(blocked, peer)
  const dm = useDmRoom(peer, true)
  const room = dm.data?.room ?? ''
  const chat = useEventChat(room, focused && !!room && !hiding)
  const send = useSendChat(room)
  const mod = useModeration('dm-chat')
  const guard = useChatGuard('dm-chat')
  const [text, setText] = useState('')
  const [hidden, setHidden] = useState<number[]>([])
  const who = dm.data?.peer.name || name || 'Dentro user'
  const messages = visibleMessages(chat.data?.messages ?? [], blocked, hidden)

  function submit() {
    const body = text.trim()
    if (!body || !room || send.isPending || !guard.allow(body)) return
    send.mutate(body, {
      onSuccess: () => {
        guard.record(body)
        setText('')
      },
      onError: guard.refused,
    })
  }

  function askReport(m: ChatMessage) {
    if (m.mine) return
    const onReported = () => setHidden((h) => [...h, m.id])
    const person = blockableAuthor(m)
    if (person) mod.messageMenu(person, m.id, onReported)
    else mod.report('message', String(m.id), t('Report this message?'), onReported)
  }

  if (dm.isError) {
    return (
      <DentroUiCard style={{ padding: 14 }}>
        <Text className="font-sans text-sm text-neutral-500">
          {notYet(dm.error) ? t('Friend chats unavailable') : errorText(dm.error)}
        </Text>
      </DentroUiCard>
    )
  }

  if (hiding) {
    return (
      <DentroUiCard style={{ gap: 10, padding: 14 }}>
        <Text className="font-sans text-base font-bold text-neutral-900 dark:text-white" numberOfLines={1}>
          {who}
        </Text>
        <Text className="font-sans text-sm text-neutral-500">
          {t("You blocked this person. You won't see their messages on this phone.")}
        </Text>
        <Button size="sm" variant="secondary" onPress={() => mod.unblock(peer)}>
          {t('Unblock')}
        </Button>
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
        <Button size="sm" variant="ghost" onPress={() => mod.report('user', peer, t('Report {name}?', { name: who }))}>
          {t('Report')}
        </Button>
        <Button size="sm" variant="ghost" onPress={() => mod.block({ id: peer, name: who })}>
          {t('Block')}
        </Button>
      </View>
      <ChatUiPrivacyNote scope="private" />
      {dm.isLoading || chat.isLoading ? (
        <Text className="font-sans text-sm text-neutral-500">{t('Loading the chat...')}</Text>
      ) : chat.isError ? (
        <Text className="font-sans text-sm text-neutral-500">
          {notYet(chat.error) ? t('Friend chats unavailable') : errorText(chat.error)}
        </Text>
      ) : !messages.length && !chat.more ? (
        <Text className="font-sans text-sm text-neutral-500">{t('No messages')}</Text>
      ) : (
        <ChatUiList
          loadingOlder={chat.loadingOlder}
          messages={messages}
          more={chat.more}
          onOlder={() => void chat.loadOlder()}
          renderItem={(m) => (
            <Pressable
              key={m.id}
              accessibilityHint={m.mine ? undefined : t('Hold: block or report')}
              className="flex-row gap-2"
              delayLongPress={400}
              onLongPress={() => askReport(m)}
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
            maxLength={MAX_LEN}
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
    </DentroUiCard>
  )
}
