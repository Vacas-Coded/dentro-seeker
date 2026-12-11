import { Pressable, Text, View } from 'react-native'

import { CURRENCIES, setCurrency, useCurrency } from '@/features/catalog/money'

export function MarketUiCurrencyPicker() {
  const cur = useCurrency()
  return (
    <View className="flex-row gap-2" accessibilityRole="radiogroup">
      {CURRENCIES.map((c) => (
        <Pressable
          key={c}
          accessibilityRole="radio"
          accessibilityState={{ selected: c === cur }}
          onPress={() => setCurrency(c)}
          className={
            c === cur
              ? 'rounded-full bg-neutral-900 px-3 py-1 dark:bg-white'
              : 'rounded-full border border-neutral-300 px-3 py-1 dark:border-neutral-700'
          }
        >
          <Text
            className={
              c === cur
                ? 'text-xs font-semibold text-white dark:text-black'
                : 'text-xs text-neutral-700 dark:text-neutral-300'
            }
          >
            {c}
          </Text>
        </Pressable>
      ))}
    </View>
  )
}
