import Ionicons from '@expo/vector-icons/Ionicons'
import { Button } from 'heroui-native/button'
import { useToast } from 'heroui-native/toast'
import { type ReactElement, useMemo, useRef } from 'react'
import { ActivityIndicator, FlatList, Text, View } from 'react-native'

import { ApiError, type ChatMessage } from '@/api/client'
import { errorText } from '@/features/dentro/dentro-errors'
import {
  type ChatBlock,
  type ChatSent,
  chatBlock,
  chatRefusal,
  RATE_WINDOW_MS,
  REPEAT_MS,
} from '@/features/market/chat-filter'
import { colors } from '@/features/shell/theme'
import { useT } from '@/i18n/i18n'

const HEIGHT = 360

/** Safety line at the top of every chat (Redox feedback 15-dic, 17:04 UTC): public, 1:1 and with the seller. */
export function ChatUiPrivacyNote({ scope }: { scope: 'public' | 'private' }) {
  const t = useT()
  return (
    <View className="flex-row items-center gap-1.5">
      <Ionicons color={colors.warnSoft} name="shield-outline" size={14} />
      <Text className="flex-1 font-sans text-xs leading-5" style={{ color: colors.warnSoft }}>
        {`${scope === 'public' ? t('Public') : t('Private')} · ${t('Never share your private info (personal data, seed phrase)')}`}
      </Text>
    </View>
  )
}

/**
 * Chat messages in a box of fixed max height with its own virtualized list (feedback Papito / Redox, 15-dic): the page
 * no longer grows with the conversation. Newest at the bottom; scrolling to the top loads 50 older ones from the server
 * (`onOlder`, useEventChat), «Older» as a fallback.
 */
export function ChatUiList({
  messages,
  renderItem,
  more,
  loadingOlder,
  onOlder,
}: {
  messages: ChatMessage[]
  renderItem: (m: ChatMessage) => ReactElement
  more: boolean
  loadingOlder: boolean
  onOlder: () => void
}) {
  const t = useT()
  const data = useMemo(() => [...messages].reverse(), [messages])
  return (
    <FlatList
      contentContainerStyle={{ gap: 10 }}
      data={data}
      initialNumToRender={15}
      inverted
      keyExtractor={(m) => String(m.id)}
      keyboardShouldPersistTaps="handled"
      ListFooterComponent={
        loadingOlder ? (
          <ActivityIndicator size="small" />
        ) : more ? (
          <View className="items-center">
            <Button size="sm" variant="ghost" onPress={onOlder}>
              {t('Older')}
            </Button>
          </View>
        ) : undefined
      }
      maxToRenderPerBatch={20}
      nestedScrollEnabled
      // Inverted: the end is the top, i.e. the oldest message.
      onEndReached={more ? onOlder : undefined}
      onEndReachedThreshold={0.2}
      renderItem={({ item }) => renderItem(item)}
      style={{ maxHeight: HEIGHT }}
      windowSize={5}
    />
  )
}

/**
 * Send guard: `allow` blocks (and says why) what the chat filter catches before sending; `refused` shows the short
 * reason when the server blocks a message (sides-app#690 chat_* codes), or «Not sent» + the error otherwise.
 */
export function useChatGuard(toastId: string) {
  const t = useT()
  const { toast } = useToast()
  const sent = useRef<ChatSent[]>([])
  function say(why: ChatBlock | 'Not allowed') {
    toast.show({
      description: why === 'Too fast · wait' ? undefined : why === 'Too long' ? t('Max 500') : t('Edit it'),
      id: toastId,
      label: t(why),
      placement: 'bottom',
      variant: 'danger',
    })
  }
  return {
    allow(body: string) {
      const now = Date.now()
      sent.current = sent.current.filter((s) => now - s.at < Math.max(REPEAT_MS, RATE_WINDOW_MS))
      const why = chatBlock(body, sent.current, now)
      if (why) say(why)
      return !why
    },
    record(body: string) {
      sent.current.push({ body, at: Date.now() })
    },
    refused(error: unknown) {
      const why = error instanceof ApiError ? chatRefusal(error.code, error.status) : null
      if (why) return say(why)
      toast.show({
        description: errorText(error),
        id: toastId,
        label: t('Not sent'),
        placement: 'bottom',
        variant: 'danger',
      })
    },
  }
}
