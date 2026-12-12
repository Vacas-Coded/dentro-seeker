import { Linking, Pressable, Text } from 'react-native'

import { WEB_BASE } from '@/api/config'

/** Link to the Dentro web app for what the phone app doesn't do yet (offers, chat). */
export function DentroUiOpenOnWeb({ label, path = '/' }: { label: string; path?: string }) {
  return (
    <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(`${WEB_BASE}${path}`)}>
      <Text className="text-sm text-neutral-600 underline dark:text-neutral-300">{label} ↗</Text>
      <Text className="text-xs text-neutral-500 dark:text-neutral-400">
        The web app has its own sign-in (email or wallet), separate from this app for now.
      </Text>
    </Pressable>
  )
}
