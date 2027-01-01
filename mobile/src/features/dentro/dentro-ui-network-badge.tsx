import { Text, View } from 'react-native'

import { IS_MAINNET, NETWORK_LABEL } from '@/api/config'
import { colors, fonts, radii } from '@/features/shell/theme'
import { useT } from '@/i18n/i18n'

/** Always-visible reminder that payments run on Solana devnet with test USDC (web beta bar colours). Nothing on mainnet, as on the web. */
export function DentroUiNetworkBadge() {
  const t = useT()
  if (IS_MAINNET) return null
  return (
    <View
      accessibilityLabel={t('Solana {network} · test money', { network: NETWORK_LABEL })}
      accessibilityRole="text"
      style={{
        alignItems: 'center',
        backgroundColor: 'rgba(251,191,36,0.1)',
        borderColor: 'rgba(251,191,36,0.32)',
        borderRadius: radii.pill,
        borderWidth: 1,
        flexDirection: 'row',
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 4,
      }}
    >
      <View style={{ backgroundColor: colors.warn, borderRadius: 3, height: 6, width: 6 }} />
      <Text style={{ color: colors.warnSoft, fontFamily: fonts.body, fontSize: 12, fontWeight: '600' }}>
        {NETWORK_LABEL}
      </Text>
    </View>
  )
}
