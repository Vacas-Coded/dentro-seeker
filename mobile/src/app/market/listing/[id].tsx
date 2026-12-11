import { useLocalSearchParams } from 'expo-router'

import { MarketFeatureListing } from '@/features/market/market-feature-listing'

export default function MarketListing() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <MarketFeatureListing id={String(id)} />
}
