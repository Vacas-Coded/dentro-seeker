import { Linking, Pressable, Text } from 'react-native'

import { COINGECKO_ATTRIBUTION } from '@/api/config'

/** Required wherever CoinGecko data is shown. */
export function DentroUiAttribution({ extra }: { extra?: string }) {
  return (
    <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(COINGECKO_ATTRIBUTION.url)}>
      <Text className="text-xs text-neutral-500 dark:text-neutral-400">
        <Text className="underline">{COINGECKO_ATTRIBUTION.label}</Text>
        {extra ? ` · ${extra}` : ''}
      </Text>
    </Pressable>
  )
}
