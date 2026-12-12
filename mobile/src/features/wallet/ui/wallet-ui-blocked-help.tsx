import { Button } from 'heroui-native/button'
import { Text, View } from 'react-native'

import { APP_DOMAIN } from '@/api/config'
import { setWalletCompat, useWalletCompat } from '@/features/wallet/data-access/wallet-identity'
import { useT } from '@/i18n/i18n'

/**
 * Shown when the wallet closed without signing a payment. Seed Vault Wallet's "Scam site detected" block reaches the
 * app as a plain cancel (MWA has no separate error for it), so the text is conditional: if the wallet showed that
 * warning, it is about the test web address, and compatibility mode (no web address in the wallet identity) or Phantom
 * on devnet get around it. See wallet-identity.ts.
 */
export function WalletUiBlockedHelp() {
  const t = useT()
  const compat = useWalletCompat()
  return (
    <View
      accessibilityLabel={t('Did your wallet block this payment?')}
      style={{
        backgroundColor: 'rgba(251,191,36,0.08)',
        borderColor: 'rgba(251,191,36,0.3)',
        borderRadius: 12,
        borderWidth: 1,
        gap: 8,
        padding: 12,
      }}
    >
      <Text className="font-sans text-sm font-bold text-neutral-900 dark:text-white">
        {t('Did your wallet block this payment?')}
      </Text>
      <Text className="font-sans text-xs leading-relaxed text-neutral-700 dark:text-neutral-300">
        {t(
          'If it said "Scam site detected" ("Sitio web fraudulento detectado"), that is a false alarm about the address of the Dentro test web app ({domain}), not about the payment: wallets distrust shared *.vercel.app addresses. Nothing was paid.',
          { domain: APP_DOMAIN },
        )}
      </Text>
      {compat ? (
        <Text className="font-sans text-xs leading-relaxed text-neutral-700 dark:text-neutral-300">
          {t(
            'Compatibility mode is on: your wallet sees Dentro without the web address. Try again and approve the connection in the wallet.',
          )}
        </Text>
      ) : (
        <Button size="sm" variant="outline" onPress={() => setWalletCompat(true)}>
          {t('Use wallet compatibility mode')}
        </Button>
      )}
      <Text className="font-sans text-xs leading-relaxed text-neutral-700 dark:text-neutral-300">
        {t(
          'Still blocked? Use Phantom: in Phantom, Settings › Developer settings › Testnet mode › Solana Devnet. Then, in the Wallet tab, sign out of Dentro and sign in again choosing Phantom.',
        )}
      </Text>
    </View>
  )
}
