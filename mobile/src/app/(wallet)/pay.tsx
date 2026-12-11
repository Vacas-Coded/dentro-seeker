import { useLocalSearchParams } from 'expo-router'

import { PayFeatureTokens } from '@/features/pay/pay-feature-tokens'

export default function Pay() {
  const { need } = useLocalSearchParams<{ need?: string }>()
  const n = Number(need)
  return <PayFeatureTokens need={Number.isFinite(n) && n > 0 ? n : 25} />
}
