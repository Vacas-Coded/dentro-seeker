import { Button } from 'heroui-native/button'
import { useToast } from 'heroui-native/toast'
import { type ReactElement, useRef, useState } from 'react'
import { FlatList, View } from 'react-native'

import type { ChatMessage } from '@/api/client'
import { type ChatSent, chatBlock, RATE_WINDOW_MS, REPEAT_MS } from '@/features/market/chat-filter'
import { useT } from '@/i18n/i18n'

const PAGE = 30
const HEIGHT = 360

/**
 * Chat messages in a box of fixed max height with its own list (feedback Papito, 15-dic): the page no longer grows
 * with the conversation. Newest at the bottom; only the last 30 are drawn, «Older» adds 30 more.
 */
export function ChatUiList({
  messages,
  renderItem,
}: {
  messages: ChatMessage[]
  renderItem: (m: ChatMessage) => ReactElement
}) {
  const t = useT()
  const [shown, setShown] = useState(PAGE)
  const data = messages.slice(-shown).reverse()
  return (
    <FlatList
      contentContainerStyle={{ gap: 10 }}
      data={data}
      initialNumToRender={15}
      inverted
      keyExtractor={(m) => String(m.id)}
      keyboardShouldPersistTaps="handled"
      ListFooterComponent={
        messages.length > shown ? (
          <View className="items-center">
            <Button size="sm" variant="ghost" onPress={() => setShown((n) => n + PAGE)}>
              {t('Older')}
            </Button>
          </View>
        ) : undefined
      }
      nestedScrollEnabled
      renderItem={({ item }) => renderItem(item)}
      style={{ maxHeight: HEIGHT }}
      windowSize={5}
    />
  )
}

/** Client-side send guard: returns false (and shows why) when `body` is blocked by the chat filter. */
export function useChatGuard(toastId: string) {
  const t = useT()
  const { toast } = useToast()
  const sent = useRef<ChatSent[]>([])
  return {
    allow(body: string) {
      const now = Date.now()
      sent.current = sent.current.filter((s) => now - s.at < Math.max(REPEAT_MS, RATE_WINDOW_MS))
      const why = chatBlock(body, sent.current, now)
      if (why) {
        toast.show({
          description: why === 'Too fast' ? t('Wait 30 s') : t('Edit it'),
          id: toastId,
          label: t(why),
          placement: 'bottom',
          variant: 'danger',
        })
        return false
      }
      return true
    },
    record(body: string) {
      sent.current.push({ body, at: Date.now() })
    },
  }
}
