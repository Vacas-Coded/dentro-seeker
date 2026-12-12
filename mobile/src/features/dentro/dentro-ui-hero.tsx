import { Text, View } from 'react-native'

import { API_NETWORK } from '@/api/config'
import { DentroUiChip, DentroUiLogoMark } from '@/features/dentro/dentro-ui-kit'
import { fonts } from '@/features/shell/theme'
import { useT } from '@/i18n/i18n'

/** Brand block of the Wallet tab: logo tile, gradient-coloured wordmark in the display face, test-network chip. */
export function DentroUiHero() {
  const t = useT()
  return (
    <View className="items-center gap-3 pt-6 pb-2">
      <DentroUiLogoMark size={64} />
      <Text className="text-brand" style={{ fontFamily: fonts.display, fontSize: 44, lineHeight: 50 }}>
        Dentro
      </Text>
      <Text className="text-center font-sans text-base leading-6 text-neutral-500 dark:text-neutral-400">
        {t('Buy and sell event tickets safely. Payments wait in escrow until you are in.')}
      </Text>
      <DentroUiChip
        icon="flask-outline"
        label={t('Solana {network} · test app', { network: API_NETWORK })}
        tone="warn"
      />
    </View>
  )
}
