import Ionicons from '@expo/vector-icons/Ionicons'
import { Button } from 'heroui-native/button'
import { Text, View } from 'react-native'

import { errorText, OFFLINE_TEXT } from '@/features/dentro/dentro-errors'
import { DentroUiCard, DentroUiIconTile } from '@/features/dentro/dentro-ui-kit'
import { colors } from '@/features/shell/theme'
import { useT } from '@/i18n/i18n'

/** Plain-language error (offline, server, wallet) with a retry button. */
export function DentroUiErrorState({
  error,
  title,
  onRetry,
  retrying,
}: {
  error: unknown
  title?: string
  onRetry?: () => void
  retrying?: boolean
}) {
  const t = useT()
  const text = errorText(error)
  const offline = text === t(OFFLINE_TEXT)
  return (
    <DentroUiCard style={{ alignItems: 'center', gap: 8, padding: 20 }}>
      <Ionicons
        color={offline ? colors.warn : colors.neg}
        name={offline ? 'cloud-offline-outline' : 'alert-circle-outline'}
        size={32}
      />
      <Text className="text-center font-sans text-base font-bold text-neutral-900 dark:text-white">
        {offline ? t("You're offline") : (title ?? t('Unavailable'))}
      </Text>
      <Text className="text-center font-sans text-sm text-neutral-600 dark:text-neutral-300">{text}</Text>
      {onRetry ? (
        <Button isDisabled={retrying} size="sm" variant="outline" onPress={onRetry}>
          {retrying ? t('Trying again...') : t('Try again')}
        </Button>
      ) : null}
    </DentroUiCard>
  )
}

/** Friendly empty state (web .empty: tilted gradient ticket tile, bold title, muted text). */
export function DentroUiEmptyState({
  icon,
  title,
  text,
  children,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name']
  title: string
  text?: string
  children?: React.ReactNode
}) {
  return (
    <View className="items-center gap-2 rounded-3xl border border-dashed border-neutral-300 px-6 pt-7 pb-6 dark:border-neutral-700">
      <DentroUiIconTile icon={icon} size={64} />
      <Text className="mt-3 text-center font-sans text-lg font-extrabold text-neutral-900 dark:text-white">
        {title}
      </Text>
      {text ? (
        <Text className="text-center font-sans text-sm leading-5 text-neutral-600 dark:text-neutral-300">{text}</Text>
      ) : null}
      {children ? <View className="mt-2">{children}</View> : null}
    </View>
  )
}
