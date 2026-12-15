import { Image, Text, View } from 'react-native'

/** Token logo from CoinGecko, or its first letter when there is none. */
export function PayUiTokenIcon({
  image,
  symbol,
  size = 32,
}: {
  image: string | null
  symbol: string | null
  size?: number
}) {
  if (image) {
    return (
      <Image
        source={{ uri: image }}
        style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#20202a' }}
      />
    )
  }
  return (
    <View
      className="items-center justify-center rounded-full bg-neutral-200 dark:bg-neutral-800"
      style={{ width: size, height: size }}
    >
      <Text className="font-bold text-neutral-700 dark:text-neutral-200">
        {(symbol || '?').slice(0, 1).toUpperCase()}
      </Text>
    </View>
  )
}
