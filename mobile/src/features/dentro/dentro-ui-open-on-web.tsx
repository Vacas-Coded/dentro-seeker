import Ionicons from '@expo/vector-icons/Ionicons'
import { Linking, Pressable, Text, View } from 'react-native'

import { currentHost } from '@/api/host'
import { colors, fonts, radii } from '@/features/shell/theme'
import { useT } from '@/i18n/i18n'

/** Link to the Dentro web app for what the phone app doesn't do yet (offers, chat). */
export function DentroUiOpenOnWeb({ label, path = '/' }: { label: string; path?: string }) {
  const t = useT()
  return (
    <Pressable
      accessibilityRole="link"
      className="border-neutral-200 dark:border-neutral-800"
      onPress={() => void Linking.openURL(`${currentHost().web}${path}`)}
      style={{
        borderRadius: radii.md,
        borderStyle: 'dashed',
        borderWidth: 1,
        flexDirection: 'row',
        gap: 12,
        padding: 14,
      }}
    >
      <Ionicons color={colors.acc} name="open-outline" size={18} style={{ marginTop: 2 }} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text
          className="font-sans text-sm text-neutral-800 dark:text-neutral-100"
          style={{ fontFamily: fonts.body, fontWeight: '600' }}
        >
          {label} ↗
        </Text>
        <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">
          {t('The web app has its own sign-in (email or wallet), separate from this app for now.')}
        </Text>
      </View>
    </Pressable>
  )
}
