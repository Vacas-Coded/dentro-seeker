import { useQuery } from '@tanstack/react-query'
import { Link } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Image, Pressable, Text, View } from 'react-native'

import { api } from '@/api/client'
import { useCurrency, useRates } from '@/features/catalog/money'
import { DentroUiAttribution } from '@/features/dentro/dentro-ui-attribution'
import { DentroUiEmptyState, DentroUiErrorState } from '@/features/dentro/dentro-ui-error-state'
import { DentroUiChip } from '@/features/dentro/dentro-ui-kit'
import { CAN_PAY, compactAmount, toLocal } from '@/features/pay/pay-format'
import { ellipsify } from '@/features/wallet/util/ellipsify'
import { useT } from '@/i18n/i18n'

const NEED = 25

// Tokens the connected wallet holds that Dentro accepts (same /api/pay?tokens=1 check as the "What can pay" screen,
// same query key so both share the cache), sorted by value. Tokens that can't pay fold into one chip.
export function WalletFeatureTokens({ address }: { address: string }) {
  const t = useT()
  const cur = useCurrency()
  const rates = useRates()
  const q = useQuery({
    queryKey: ['dentro', 'tokens', address, NEED],
    queryFn: () => api.walletTokens(address, NEED),
    staleTime: 15_000,
  })
  const held = (q.data?.tokens ?? []).filter((x) => x.amount > 0)
  const valid = held.filter((x) => CAN_PAY.has(x.status)).sort((a, b) => (b.value_usd ?? 0) - (a.value_usd ?? 0))
  const notValid = held.length - valid.length
  const details = { pathname: '/profile/pay', params: { need: String(NEED) } } as const

  return (
    <Card className="w-full gap-2 p-4" testID="wallet-valid-tokens">
      <Card.Body className="gap-3">
        <View className="flex-row items-center justify-between">
          <Card.Title className="font-sans text-lg font-bold">{t('Valid tokens')}</Card.Title>
          <Link asChild href={details}>
            <Button size="sm" variant="ghost">
              {t('Details')}
            </Button>
          </Link>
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
                {x.image ? (
                  <Image
                    source={{ uri: x.image }}
                    style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#20202a' }}
                  />
                ) : (
                  <View className="h-8 w-8 items-center justify-center rounded-full bg-neutral-200 dark:bg-neutral-800">
                    <Text className="font-bold text-neutral-700 dark:text-neutral-200">
                      {(x.symbol || '?').slice(0, 1).toUpperCase()}
                    </Text>
                  </View>
                )}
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
        <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">{t('Read-only · mainnet')}</Text>
        <DentroUiAttribution />
      </Card.Body>
    </Card>
  )
}
