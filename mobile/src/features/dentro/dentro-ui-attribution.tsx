import { Linking, Pressable, Text, View } from 'react-native'

import { COINGECKO_ATTRIBUTION } from '@/api/config'
import { colors, fonts } from '@/features/shell/theme'

/** Required wherever CoinGecko data is shown. Styled like the web footer note: small muted text, violet link. */
export function DentroUiAttribution({ extra }: { extra?: string }) {
  return (
    <Pressable
      accessibilityRole="link"
      hitSlop={8}
      onPress={() => void Linking.openURL(COINGECKO_ATTRIBUTION.url)}
      style={{ alignItems: 'center', flexDirection: 'row', gap: 6 }}
    >
      <View style={{ backgroundColor: colors.ok, borderRadius: 3, height: 6, width: 6 }} />
      <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400" style={{ flexShrink: 1 }}>
        <Text
          style={{ color: colors.accSoft, fontFamily: fonts.body, fontWeight: '600', textDecorationLine: 'underline' }}
        >
          {COINGECKO_ATTRIBUTION.label}
        </Text>
        {extra ? ` · ${extra}` : ''}
      </Text>
    </Pressable>
  )
}
