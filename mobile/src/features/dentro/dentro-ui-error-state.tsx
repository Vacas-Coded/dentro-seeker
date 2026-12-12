import Ionicons from '@expo/vector-icons/Ionicons'
import { Button } from 'heroui-native/button'
import { Text, View } from 'react-native'

import { errorText, OFFLINE_TEXT } from '@/features/dentro/dentro-errors'

/** Plain-language error (offline, server, wallet) with a retry button. */
export function DentroUiErrorState({
  error,
  title = "Couldn't load this",
  onRetry,
  retrying,
}: {
  error: unknown
  title?: string
  onRetry?: () => void
  retrying?: boolean
}) {
  const text = errorText(error)
  const offline = text === OFFLINE_TEXT
  return (
    <View className="items-center gap-2 rounded-2xl border border-neutral-200 p-5 dark:border-neutral-800">
      <Ionicons color="#9CA3AF" name={offline ? 'cloud-offline-outline' : 'alert-circle-outline'} size={32} />
      <Text className="text-center text-base font-semibold text-neutral-900 dark:text-white">
        {offline ? "You're offline" : title}
      </Text>
      <Text className="text-center text-sm text-neutral-600 dark:text-neutral-300">{text}</Text>
      {onRetry ? (
        <Button isDisabled={retrying} size="sm" variant="outline" onPress={onRetry}>
          {retrying ? 'Trying again...' : 'Try again'}
        </Button>
      ) : null}
    </View>
  )
}

/** Friendly empty state. */
export function DentroUiEmptyState({
  icon,
  title,
  text,
  children,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name']
  title: string
  text: string
  children?: React.ReactNode
}) {
  return (
    <View className="items-center gap-2 rounded-2xl border border-dashed border-neutral-300 p-6 dark:border-neutral-700">
      <Ionicons color="#8B93F8" name={icon} size={36} />
      <Text className="text-center text-base font-semibold text-neutral-900 dark:text-white">{title}</Text>
      <Text className="text-center text-sm text-neutral-600 dark:text-neutral-300">{text}</Text>
      {children}
    </View>
  )
}
