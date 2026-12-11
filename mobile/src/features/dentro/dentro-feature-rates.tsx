import { useQuery } from '@tanstack/react-query'
import { Card } from 'heroui-native/card'
import { Linking, Pressable, Text, View } from 'react-native'

import { api } from '@/api/client'
import { COINGECKO_ATTRIBUTION } from '@/api/config'

// Live USDC rates through the Dentro API (CoinGecko server-side). Shows CoinGecko attribution.
export function DentroFeatureRates() {
  const rates = useQuery({ queryKey: ['dentro', 'rates'], queryFn: api.rates, staleTime: 30_000 })
  const usdc = rates.data?.usdc

  return (
    <Card className="w-full gap-2 p-4">
      <Card.Body className="gap-2">
        <Card.Title className="text-lg font-bold">1 USDC today</Card.Title>
        {usdc ? (
          <View className="flex-row flex-wrap gap-x-4 gap-y-1">
            <Text className="text-base text-neutral-900 dark:text-white">${usdc.usd.toFixed(4)}</Text>
            <Text className="text-base text-neutral-900 dark:text-white">€{usdc.eur.toFixed(4)}</Text>
            <Text className="text-base text-neutral-900 dark:text-white">£{usdc.gbp.toFixed(4)}</Text>
            <Text className="text-base text-neutral-900 dark:text-white">AED {usdc.aed.toFixed(4)}</Text>
          </View>
        ) : (
          <Text className="text-sm text-neutral-500 dark:text-neutral-400">
            {rates.isError ? 'Rates unavailable right now.' : 'Loading rates...'}
          </Text>
        )}
        <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(COINGECKO_ATTRIBUTION.url)}>
          <Text className="text-xs text-neutral-500 underline dark:text-neutral-400">
            {COINGECKO_ATTRIBUTION.label}
          </Text>
        </Pressable>
      </Card.Body>
    </Card>
  )
}
