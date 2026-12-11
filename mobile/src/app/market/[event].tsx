import { useLocalSearchParams } from 'expo-router'

import { MarketFeatureEvent } from '@/features/market/market-feature-event'

export default function MarketEvent() {
  const { event } = useLocalSearchParams<{ event: string }>()
  return <MarketFeatureEvent eventId={String(event)} />
}
