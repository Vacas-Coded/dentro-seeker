import { useLocalSearchParams } from 'expo-router'

import { PayFeatureTokens } from '@/features/pay/pay-feature-tokens'

export default function Pay() {
  // `?example=1` opens the example wallet (deep link dentro:///profile/pay?example=1, used for store screenshots).
  const { need, example } = useLocalSearchParams<{ need?: string; example?: string }>()
  const n = Number(need)
  return <PayFeatureTokens example={example === '1'} need={Number.isFinite(n) && n > 0 ? n : 25} />
}
