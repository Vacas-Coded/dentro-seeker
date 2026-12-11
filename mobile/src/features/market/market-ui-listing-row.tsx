import { Link } from 'expo-router'
import { Card } from 'heroui-native/card'
import { Pressable, Text, View } from 'react-native'

import type { Currency, Listing, UsdcRates } from '@/api/types'
import { itemName } from '@/features/catalog/catalog'
import { localPrice, usdc } from '@/features/catalog/money'

export function MarketUiListingRow({ listing: l, cur, rates }: { listing: Listing; cur: Currency; rates?: UsdcRates }) {
  const local = localPrice(l, cur, rates)
  return (
    <Link asChild href={{ pathname: '/market/listing/[id]', params: { id: l.id } }}>
      <Pressable accessibilityRole="button">
        <Card className="gap-1 p-4">
          <View className="flex-row items-start gap-3">
            <View className="flex-1 gap-1">
              <Card.Title className="text-base font-bold">{itemName(l)}</Card.Title>
              <Card.Description numberOfLines={2}>
                {l.seller?.name || 'Seller'}
                {l.seller?.sales ? ` · ${l.seller.sales} sold` : ''}
                {l.note ? ` · ${l.note}` : ''}
              </Card.Description>
            </View>
            <View className="items-end">
              <Text className="text-lg font-bold text-neutral-900 dark:text-white">{local ?? usdc(l.price_usdc)}</Text>
              {local ? (
                <Text className="text-xs text-neutral-500 dark:text-neutral-400">{usdc(l.price_usdc)}</Text>
              ) : null}
            </View>
          </View>
        </Card>
      </Pressable>
    </Link>
  )
}
