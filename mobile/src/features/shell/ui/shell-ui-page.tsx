import { type PropsWithChildren, type RefObject, useEffect, useRef, useState } from 'react'
import { Keyboard, RefreshControl, ScrollView, type ScrollViewInstance, TextInput, View } from 'react-native'
import { useIsFocused } from 'expo-router'
import { cn } from 'heroui-native/utils'

import { colors } from '@/features/shell/theme'

type ShellUiPageProps = PropsWithChildren<{
  centered?: boolean
  contentClassName?: string
  contentContainerClassName?: string
  /** Pull to refresh. */
  onRefresh?: () => void
  refreshing?: boolean
}>

/** Space kept between a focused field and the top of the keyboard. */
const ABOVE_KEYBOARD = 96

/**
 * Keyboard (feedback 0282c2b8): the app draws edge to edge, so Android no longer shrinks the window when the keyboard
 * opens and a field low on the page ended up under it. While the keyboard is up the page gets its height as extra
 * bottom space and scrolls the focused field above it. Taps on buttons go through with the keyboard open (Save in
 * Profile used to only close the keyboard, feedback 90082bc5).
 */
function useKeyboardSpace(scroll: RefObject<ScrollViewInstance | null>) {
  const [height, setHeight] = useState(0)
  // Tabs keep other pages mounted: only the page on screen reacts.
  const focused = useIsFocused()
  useEffect(() => {
    if (!focused) return
    const show = Keyboard.addListener('keyboardDidShow', (e) => {
      setHeight(e.endCoordinates.height)
      // after the extra space is laid out
      setTimeout(() => {
        const input = TextInput.State.currentlyFocusedInput()
        if (input && scroll.current)
          scroll.current.scrollResponderScrollNativeHandleToKeyboard(input, ABOVE_KEYBOARD, true)
      }, 60)
    })
    const hide = Keyboard.addListener('keyboardDidHide', () => setHeight(0))
    return () => {
      show.remove()
      hide.remove()
      setHeight(0)
    }
  }, [focused, scroll])
  return height
}

export function ShellUiPage({
  centered,
  contentClassName,
  contentContainerClassName,
  children,
  onRefresh,
  refreshing = false,
}: ShellUiPageProps) {
  const scroll = useRef<ScrollViewInstance>(null)
  const keyboard = useKeyboardSpace(scroll)
  return (
    <ScrollView
      ref={scroll}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            colors={[colors.acc]}
            onRefresh={onRefresh}
            progressBackgroundColor={colors.bg3}
            refreshing={refreshing}
          />
        ) : undefined
      }
      className="flex-1 bg-background"
      contentContainerStyle={{ flexGrow: 1, paddingBottom: keyboard ? keyboard + 32 : undefined }}
      contentContainerClassName={cn(
        'gap-5 px-4 pt-2 pb-8',
        {
          'flex-grow justify-center ': centered,
        },
        contentContainerClassName,
      )}
      contentInsetAdjustmentBehavior="automatic"
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
    >
      <View className={cn('gap-5', contentClassName)}>{children}</View>
    </ScrollView>
  )
}
