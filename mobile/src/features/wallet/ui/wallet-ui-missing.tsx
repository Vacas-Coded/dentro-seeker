import { Alert, Linking } from 'react-native'

import { WALLET_INSTALL_LINKS, WALLET_NOT_FOUND_TEXT } from '@/features/wallet/util/wallet-errors'

/** Explains that a Mobile Wallet Adapter wallet is needed and offers to install one. */
export function showWalletMissing() {
  Alert.alert('No wallet app found', WALLET_NOT_FOUND_TEXT, [
    ...WALLET_INSTALL_LINKS.map((w) => ({ text: `Get ${w.label}`, onPress: () => void Linking.openURL(w.url) })),
    { text: 'OK', style: 'cancel' as const },
  ])
}
