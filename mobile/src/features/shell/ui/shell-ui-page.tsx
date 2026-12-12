import { RefreshControl, ScrollView, View } from 'react-native'
import type { PropsWithChildren } from 'react'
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

export function ShellUiPage({
  centered,
  contentClassName,
  contentContainerClassName,
  children,
  onRefresh,
  refreshing = false,
}: ShellUiPageProps) {
  return (
    <ScrollView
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
      contentContainerStyle={{ flexGrow: 1 }}
      contentContainerClassName={cn(
        'gap-5 px-4 pt-2 pb-8',
        {
          'flex-grow justify-center ': centered,
        },
        contentContainerClassName,
      )}
      contentInsetAdjustmentBehavior="automatic"
    >
      <View className={cn('gap-5', contentClassName)}>{children}</View>
    </ScrollView>
  )
}
