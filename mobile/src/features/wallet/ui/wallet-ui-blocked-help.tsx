import { Text, View } from 'react-native'

import { IS_MAINNET } from '@/api/config'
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
      accessibilityLabel={t('Wallet blocked it?')}
      style={{
        backgroundColor: 'rgba(251,191,36,0.08)',
        borderColor: 'rgba(251,191,36,0.3)',
        borderRadius: 12,
        borderWidth: 1,
        gap: 8,
        padding: 12,
      }}
    >
      <Text className="font-sans text-sm font-bold text-neutral-900 dark:text-white">{t('Wallet blocked it?')}</Text>
      {host.own ? (
        <Text className="font-sans text-xs leading-relaxed text-neutral-700 dark:text-neutral-300">
          {t('"Scam site" · not paid · now {domain} · tell us', { domain: host.domain })}
        </Text>
      ) : (
        <>
          <Text className="font-sans text-xs leading-relaxed text-neutral-700 dark:text-neutral-300">
            {t('"Scam site" = false alarm ({domain}) · not paid', { domain: host.domain })}
          </Text>
          <Text className="font-sans text-xs leading-relaxed text-neutral-700 dark:text-neutral-300">
            {t('Seed Vault still blocks · fix coming')}
          </Text>
        </>
      )}
      {IS_MAINNET ? null : (
        <Text className="font-sans text-xs leading-relaxed text-neutral-700 dark:text-neutral-300">
          {t('Phantom › Settings › Developer › Testnet › Devnet, then sign in again')}
        </Text>
      )}
    </View>
  )
}
