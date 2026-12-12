import { Text, View } from 'react-native'

import { NETWORK_LABEL } from '@/api/config'

/** Always-visible reminder that payments run on Solana devnet with test USDC. */
export function DentroUiNetworkBadge() {
  return (
    <View
      accessibilityLabel={`Network: Solana ${NETWORK_LABEL}. Test money only.`}
      accessibilityRole="text"
      className="flex-row items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 dark:bg-amber-900"
    >
      <View className="h-1.5 w-1.5 rounded-full bg-amber-500" />
      <Text className="text-xs font-semibold text-amber-800 dark:text-amber-200">Network: {NETWORK_LABEL}</Text>
    </View>
  )
}
