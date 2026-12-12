import { Card } from 'heroui-native/card'
import { Text, View } from 'react-native'

import { useRates } from '@/features/catalog/money'
import { DentroUiAttribution } from '@/features/dentro/dentro-ui-attribution'
import { DentroUiChip } from '@/features/dentro/dentro-ui-kit'

// Live USDC rates through the Dentro API (CoinGecko server-side). Shows CoinGecko attribution.
export function DentroFeatureRates() {
  const rates = useRates()
  const usdc = rates.data?.usdc

  return (
    <Card className="w-full gap-2 p-4">
      <Card.Body className="gap-2">
        <Card.Title className="font-sans text-lg font-bold">1 USDC today</Card.Title>
        {usdc ? (
          <View className="flex-row flex-wrap gap-2">
            <DentroUiChip label={`$${usdc.usd.toFixed(4)}`} tone="brand" />
            <DentroUiChip label={`€${usdc.eur.toFixed(4)}`} tone="brand" />
            <DentroUiChip label={`£${usdc.gbp.toFixed(4)}`} tone="brand" />
            <DentroUiChip label={`AED ${usdc.aed.toFixed(4)}`} tone="brand" />
          </View>
        ) : (
          <Text className="font-sans text-sm text-neutral-500 dark:text-neutral-400">
            {rates.isError ? 'Rates unavailable right now.' : 'Loading rates...'}
          </Text>
        )}
        <DentroUiAttribution />
      </Card.Body>
    </Card>
  )
}
