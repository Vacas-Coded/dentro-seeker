import Ionicons from '@expo/vector-icons/Ionicons'
import { Input } from 'heroui-native/input'
import { type ReactNode, useState } from 'react'
import { Keyboard, Pressable, Text, View } from 'react-native'

import { eventDropdown } from '@/features/market/market-sell-rules'
import { colors } from '@/features/shell/theme'
import { useT } from '@/i18n/i18n'

type Item = { id: string; title: string; city: string; sub: string }

/** Event search box (feedback Redox 15-Dec, #93): tapping it opens a dropdown with every event A-Z, typing filters it
 * and tapping one picks it. `children` shows while the dropdown is closed. */
export function MarketUiEventSearch({
  items,
  onSelect,
  children,
}: {
  items: Item[]
  onSelect: (id: string) => void
  children?: ReactNode
}) {
  const t = useT()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const list = eventDropdown(items, query)

  function pick(id: string) {
    setQuery('')
    setOpen(false)
    Keyboard.dismiss()
    onSelect(id)
  }

  return (
    <View className="gap-2">
      <Input
        accessibilityLabel={t('Search event')}
        autoCorrect={false}
        onChangeText={(s: string) => {
          setQuery(s)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        placeholder={t('Search event')}
        value={query}
      />
      {open ? (
        list.length ? (
          <View
            accessibilityRole="list"
            className="overflow-hidden rounded-2xl border border-neutral-300 dark:border-neutral-700"
          >
            {list.map((it, i) => (
              <Pressable
                key={it.id}
                accessibilityLabel={`${it.title}, ${it.city}`}
                accessibilityRole="button"
                className={
                  i
                    ? 'min-h-12 flex-row items-center gap-3 border-t border-neutral-200 px-3.5 py-2 dark:border-neutral-800'
                    : 'min-h-12 flex-row items-center gap-3 px-3.5 py-2'
                }
                onPress={() => pick(it.id)}
              >
                <View className="flex-1">
                  <Text className="font-sans text-sm text-neutral-900 dark:text-white" numberOfLines={1}>
                    {it.title}
                  </Text>
                  <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400" numberOfLines={1}>
                    {it.sub}
                  </Text>
                </View>
                <Ionicons color={colors.mut} name="chevron-forward" size={16} />
              </Pressable>
            ))}
          </View>
        ) : (
          <Text className="font-sans text-sm text-neutral-500 dark:text-neutral-400">{t('No events found')}</Text>
        )
      ) : (
        children
      )}
    </View>
  )
}
