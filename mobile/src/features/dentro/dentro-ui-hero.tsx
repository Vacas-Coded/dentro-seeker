import { Text, View } from 'react-native'

import { API_NETWORK } from '@/api/config'

export function DentroUiHero() {
  return (
    <View className="items-center gap-2 pt-6 pb-2">
      <Text className="text-5xl font-extrabold tracking-tight text-neutral-900 dark:text-white">Dentro</Text>
      <Text className="text-center text-base text-neutral-500 dark:text-neutral-400">
        Buy and sell event tickets safely. Payments wait in escrow until you are in.
      </Text>
      <View className="mt-1 rounded-full bg-amber-100 px-3 py-1 dark:bg-amber-900">
        <Text className="text-xs font-semibold uppercase text-amber-800 dark:text-amber-200">
          Solana {API_NETWORK} · test app
        </Text>
      </View>
    </View>
  )
}
