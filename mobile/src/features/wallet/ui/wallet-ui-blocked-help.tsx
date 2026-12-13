import { Text, View } from 'react-native'

import { useAppHost } from '@/api/host'
import { useT } from '@/i18n/i18n'

/**
 * Shown when the wallet closed without signing a payment. Seed Vault Wallet's "Scam site detected" block reaches the
 * app as a plain cancel (MWA has no separate error for it), so the text is conditional. Redox (feedback ae768e98,
 * 13-Dec): it still blocks with wallet compatibility mode on, so this box no longer offers that as the fix. The fix is
 * Dentro's own domain (identity uri, wallet-identity.ts): dentro.cloud since 14-Dec when it answers (api/host.ts);
 * on the sides-preview fallback, Phantom on devnet.
 */
export function WalletUiBlockedHelp() {
  const t = useT()
  const host = useAppHost()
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
      {host.own ? (
        <Text className="font-sans text-xs leading-relaxed text-neutral-700 dark:text-neutral-300">
          {t(
            'If it said "Scam site detected", nothing was paid. Dentro now uses its own web address ({domain}), so this should not happen any more; if it does, tell us with the feedback button.',
            { domain: host.domain },
          )}
        </Text>
      ) : (
        <>
          <Text className="font-sans text-xs leading-relaxed text-neutral-700 dark:text-neutral-300">
            {t(
              'If it said "Scam site detected", it is a false alarm about the test web address ({domain}), not about the payment. Nothing was paid.',
              { domain: host.domain },
            )}
          </Text>
          <Text className="font-sans text-xs leading-relaxed text-neutral-700 dark:text-neutral-300">
            {t(
              'Seed Vault Wallet keeps blocking it, even in compatibility mode. Dentro is moving to its own web address to fix this.',
            )}
          </Text>
        </>
      )}
      <Text className="font-sans text-xs leading-relaxed text-neutral-700 dark:text-neutral-300">
        {t(
          'To pay now, use Phantom: in Phantom, Settings › Developer settings › Testnet mode › Solana Devnet. Then, in the Wallet tab, sign out of Dentro and sign in again choosing Phantom.',
        )}
      </Text>
    </View>
  )
}
