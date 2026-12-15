import { useLocalSearchParams } from 'expo-router'

import { MarketFeatureListing } from '@/features/market/market-feature-listing'

export default function MarketListing() {
  // `?example=1` (deep link, store screenshots): also show the pay-with preview for the example wallet.
  const { id, example } = useLocalSearchParams<{ id: string; example?: string }>()
  return <MarketFeatureListing example={example === '1'} id={String(id)} />
}
