import { Alert, Linking } from 'react-native'

import { WALLET_INSTALL_LINKS, WALLET_NOT_FOUND_TEXT } from '@/features/wallet/util/wallet-errors'
import { t } from '@/i18n/i18n'

/** Explains that a Mobile Wallet Adapter wallet is needed and offers to install one. */
export function showWalletMissing() {
  Alert.alert(t('No wallet app found'), t(WALLET_NOT_FOUND_TEXT), [
    ...WALLET_INSTALL_LINKS.map((w) => ({
      text: t('Get {wallet}', { wallet: w.label }),
      onPress: () => void Linking.openURL(w.url),
    })),
    { text: t('OK'), style: 'cancel' as const },
  ])
}
