import { useQuery } from '@tanstack/react-query'
import { Link } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Pressable, Text, View } from 'react-native'

import { api } from '@/api/client'
import { useCurrency, useRates } from '@/features/catalog/money'
import { DentroUiAttribution } from '@/features/dentro/dentro-ui-attribution'
import { DentroUiEmptyState, DentroUiErrorState } from '@/features/dentro/dentro-ui-error-state'
import { DentroUiChip } from '@/features/dentro/dentro-ui-kit'
import { payableTokens } from '@/features/pay/pay-estimate'
import { compactAmount, toLocal } from '@/features/pay/pay-format'
import { PayUiTokenIcon } from '@/features/pay/pay-ui-token-icon'
import { ellipsify } from '@/features/wallet/util/ellipsify'
import { useT } from '@/i18n/i18n'

const NEED = 25

// Profile › Wallet (feedback Redox 15-dic, point 5): the tokens the connected wallet holds that Dentro accepts, same
// /api/pay?tokens=1 check as the "What can pay" screen (same query key, shared cache), sorted by value. Balances are
// Solana MAINNET (read-only) while the escrow is devnet: the chip says so. Tokens that can't pay fold into one chip.
export function WalletFeatureTokens({ address, example = false }: { address: string; example?: boolean }) {
  const t = useT()
  const cur = useCurrency()
  const rates = useRates()
  const q = useQuery({
    queryKey: ['dentro', 'tokens', address, NEED],
    queryFn: () => api.walletTokens(address, NEED),
    staleTime: 15_000,
  })
  const held = (q.data?.tokens ?? []).filter((x) => x.amount > 0)
  const valid = payableTokens(held)
  const notValid = held.length - valid.length
  const details = {
    pathname: '/profile/pay',
    params: example ? { need: String(NEED), example: '1' } : { need: String(NEED) },
  } as const

  return (
    <Card className="w-full gap-2 p-4" testID="wallet-valid-tokens">
      <Card.Body className="gap-3">
        <View className="flex-row flex-wrap items-center gap-2">
          <Card.Title className="mr-auto font-sans text-lg font-bold">{t('Valid tokens')}</Card.Title>
          <Link asChild href={details}>
            <Button size="sm" variant="ghost">
              {t('Details')}
            </Button>
          </Link>
        </View>
        <View className="flex-row flex-wrap gap-2">
          <DentroUiChip icon="globe-outline" label={t('Mainnet balance')} tone="warn" />
          {example ? <DentroUiChip icon="flask-outline" label={t('Example wallet')} /> : null}
        </View>
        {q.isLoading ? (
          <Text className="font-sans text-sm text-neutral-500">
            {t('Reading {address}...', { address: ellipsify(address) })}
          </Text>
        ) : q.isError ? (
          <DentroUiErrorState
            error={q.error}
            onRetry={() => void q.refetch()}
            retrying={q.isFetching}
            title={t('Wallet unreadable')}
          />
        ) : !valid.length ? (
          <DentroUiEmptyState icon="wallet-outline" title={t('No valid tokens')}>
            <Button isDisabled={q.isFetching} size="sm" variant="outline" onPress={() => void q.refetch()}>
              {t('Refresh')}
            </Button>
          </DentroUiEmptyState>
        ) : (
          valid.map((x) => {
            const value = toLocal(x.value_usd, cur, rates.data)
            return (
              <View key={x.mint} className="flex-row items-center gap-3">
                <PayUiTokenIcon image={x.image} symbol={x.symbol} />
                <View className="flex-1">
                  <Text className="font-sans text-base font-bold text-neutral-900 dark:text-white">
                    {x.symbol || ellipsify(x.mint, 4)}
                  </Text>
                  <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400" numberOfLines={1}>
                    {compactAmount(x.amount)}
                  </Text>
                </View>
                <Text className="font-sans text-base font-semibold text-neutral-900 dark:text-white">
                  {value ? `≈ ${value}` : '—'}
                </Text>
              </View>
            )
          })
        )}
        {notValid > 0 ? (
          <Link asChild href={details}>
            <Pressable accessibilityRole="link">
              <DentroUiChip icon="close-circle-outline" label={t('{n} not valid', { n: notValid })} />
            </Pressable>
          </Link>
        ) : null}
        <DentroUiAttribution />
      </Card.Body>
    </Card>
  )
}
