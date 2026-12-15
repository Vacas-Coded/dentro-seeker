import { useLocalSearchParams } from 'expo-router'

import { WalletFeatureEntry } from '@/features/wallet/wallet-feature-entry'

export default function Wallet() {
  // `?example=1` (deep link, store screenshots): with no wallet connected, show the example wallet's valid tokens.
  const { example } = useLocalSearchParams<{ example?: string }>()
  return <WalletFeatureEntry example={example === '1'} />
}
