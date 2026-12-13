import Ionicons from '@expo/vector-icons/Ionicons'
import type { ComponentProps, ReactNode } from 'react'
import { Text, useWindowDimensions, View } from 'react-native'

import { fonts } from '@/features/shell/theme'

export function ShellUiPageHeader({
  description = null,
  icon = null,
  title,
}: {
  description?: ReactNode | string
  icon?: ReactNode
  title: string
}) {
  return (
    <View className="gap-2">
      <View className="flex-row items-center gap-3">
        {icon}
        <Text className="flex-1 font-display text-3xl text-neutral-900 dark:text-white">{title}</Text>
      </View>
      {typeof description === 'string' ? (
        <Text className="font-sans text-base leading-6 text-neutral-600 dark:text-neutral-300">{description}</Text>
      ) : (
        description
      )}
    </View>
  )
}

export function ShellUiHeaderTitle({
  foregroundColor,
  icon,
  tintColor,
  title,
}: {
  foregroundColor: string
  icon: ComponentProps<typeof Ionicons>['name']
  tintColor: string
  title: string
}) {
  // Leave room for the back arrow and the network badge + feedback button on the right: long titles (and Spanish
  // ones) end with … instead of running under the badge.
  const { width } = useWindowDimensions()
  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', gap: 10, maxWidth: Math.max(140, width - 200) }}>
      <View
        style={{
          alignItems: 'center',
          backgroundColor: 'rgba(167,139,250,0.14)',
          borderColor: 'rgba(167,139,250,0.28)',
          borderRadius: 10,
          borderWidth: 1,
          height: 32,
          justifyContent: 'center',
          width: 32,
        }}
      >
        <Ionicons color={tintColor} name={icon} size={18} />
      </View>
      <Text
        numberOfLines={1}
        style={{
          color: foregroundColor,
          flexShrink: 1,
          fontFamily: fonts.body,
          fontSize: 19,
          fontWeight: '700',
          letterSpacing: -0.3,
        }}
      >
        {title}
      </Text>
    </View>
  )
}
