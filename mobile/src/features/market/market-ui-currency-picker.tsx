import { Pressable, Text, View } from 'react-native'

import { CURRENCIES, setCurrency, useCurrency } from '@/features/catalog/money'
import { fonts, radii } from '@/features/shell/theme'

/** Currency chips (web .chip / .chip.on). */
export function MarketUiCurrencyPicker() {
  const cur = useCurrency()
  return (
    <View className="flex-row gap-2" accessibilityRole="radiogroup">
      {CURRENCIES.map((c) => {
        const on = c === cur
        return (
          <Pressable
            key={c}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            className={on ? undefined : 'border-neutral-300 dark:border-neutral-700'}
            onPress={() => setCurrency(c)}
            style={[
              {
                borderRadius: radii.pill,
                borderWidth: 1,
                minHeight: 34,
                justifyContent: 'center',
                paddingHorizontal: 14,
              },
              on ? { backgroundColor: 'rgba(167,139,250,0.14)', borderColor: '#5b4ca0' } : null,
            ]}
          >
            <Text
              className={on ? undefined : 'text-neutral-700 dark:text-neutral-300'}
              style={[
                { fontFamily: fonts.mono, fontSize: 12.5, fontWeight: on ? '700' : '400' },
                on ? { color: '#ede9fe' } : null,
              ]}
            >
              {c}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}
