import Ionicons from '@expo/vector-icons/Ionicons'
import { useQuery } from '@tanstack/react-query'
import { useIsFocused } from 'expo-router'
import { Button } from 'heroui-native/button'
import { useEffect, useState } from 'react'
import { Pressable, Text, View } from 'react-native'

import { IS_MAINNET } from '@/api/config'
import { api } from '@/api/client'
import { useCurrency, useRates } from '@/features/catalog/money'
import { DentroUiAttribution } from '@/features/dentro/dentro-ui-attribution'
import { DentroUiErrorState } from '@/features/dentro/dentro-ui-error-state'
import { DentroUiChip } from '@/features/dentro/dentro-ui-kit'
import { estimateIn, payableTokens, pickToken, PREVIEW_REFETCH_MS, secondsAgo } from '@/features/pay/pay-estimate'
import { compactAmount, toLocal } from '@/features/pay/pay-format'
import { PayUiTokenIcon } from '@/features/pay/pay-ui-token-icon'
import { colors } from '@/features/shell/theme'
import { ellipsify } from '@/features/wallet/util/ellipsify'
import { useT } from '@/i18n/i18n'

/** Ticks once a second while `on`: only re-renders (no fetch). */
function useNow(on: boolean) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!on) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [on])
  return now
}

/**
 * Listing › pay (feedback Redox 15-dic, point 8): pick one of the tokens of this wallet that can pay `need` USDC and
 * see about how many you'd pay. Balances and prices are Solana MAINNET (read-only, sides-app /api/pay?tokens=1,
 * CoinGecko); the escrow is devnet, so the payment itself stays in USDC and this is only a preview (the real swap
 * route is mainnet-only). One fetch every ~12 s while on screen; the 1 s ticker only redraws the age and estimate.
 */
export function PayFeaturePreview({
  address,
  need,
  example = false,
}: {
  address: string
  need: number
  example?: boolean
}) {
  const t = useT()
  const cur = useCurrency()
  const rates = useRates()
  const focused = useIsFocused()
  const q = useQuery({
    queryKey: ['dentro', 'tokens', address, need],
    queryFn: () => api.walletTokens(address, need),
    staleTime: 10_000,
    refetchInterval: focused ? PREVIEW_REFETCH_MS : false,
    retry: 1,
  })
  const now = useNow(focused && !!q.data)
  const [picked, setPicked] = useState<string | null>(null)
  const list = payableTokens(q.data?.tokens)
  const tok = pickToken(list, picked)
  const est = tok ? estimateIn(need, tok, q.data?.rules?.slippageBps ?? 100) : null
  const ago = secondsAgo(q.dataUpdatedAt, now)

  return (
    <View className="gap-3" testID="pay-preview">
      <View className="flex-row flex-wrap items-center gap-2">
        <Text className="mr-auto font-sans text-base font-bold text-neutral-900 dark:text-white">{t('Pay with')}</Text>
        <DentroUiChip icon="eye-outline" label={t('Preview')} tone="brand" />
        <DentroUiChip icon="globe-outline" label={t('Mainnet balance')} tone="warn" />
        {example ? <DentroUiChip icon="flask-outline" label={t('Example wallet')} /> : null}
      </View>
      {q.isLoading ? (
        <Text className="font-sans text-sm text-neutral-500">
          {t('Reading {address}...', { address: ellipsify(address) })}
        </Text>
      ) : q.isError && !q.data ? (
        <DentroUiErrorState
          error={q.error}
          onRetry={() => void q.refetch()}
          retrying={q.isFetching}
          title={t('Wallet unreadable')}
        />
      ) : !tok ? (
        <View className="flex-row items-center gap-3">
          <Ionicons color={colors.mut} name="wallet-outline" size={20} />
          <Text className="flex-1 font-sans text-sm text-neutral-600 dark:text-neutral-300">
            {t('No valid tokens')}
          </Text>
          <Button isDisabled={q.isFetching} size="sm" variant="outline" onPress={() => void q.refetch()}>
            {t('Refresh')}
          </Button>
        </View>
      ) : (
        <>
          <View
            className="gap-1 rounded-xl px-3 py-3"
            style={{ backgroundColor: 'rgba(167,139,250,0.07)', borderColor: colors.bd2, borderWidth: 1 }}
          >
            <Text
              adjustsFontSizeToFit
              className="font-mono text-xl font-bold text-neutral-900 dark:text-white"
              numberOfLines={1}
              testID="pay-preview-estimate"
            >
              {est != null ? `≈ ${compactAmount(est)} ${tok.symbol || ''}`.trim() : '—'}
            </Text>
            <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
              <View className="flex-row items-center gap-1">
                <Ionicons color={q.isFetching ? colors.acc : colors.mut} name="time-outline" size={12} />
                <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">
                  {t('{s}s ago', { s: ago })}
                </Text>
              </View>
              <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">
                {IS_MAINNET ? t('Pays USDC') : t('Pays USDC · devnet')}
              </Text>
            </View>
          </View>
          <View className="gap-1">
            {list.map((x) => {
              const on = x.mint === tok.mint
              return (
                <Pressable
                  key={x.mint}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  onPress={() => setPicked(x.mint)}
                  style={{
                    alignItems: 'center',
                    borderRadius: 12,
                    flexDirection: 'row',
                    gap: 12,
                    paddingHorizontal: 8,
                    paddingVertical: 8,
                    backgroundColor: on ? 'rgba(167,139,250,0.12)' : 'transparent',
                    borderColor: on ? colors.acc : 'transparent',
                    borderWidth: 1,
                  }}
                  testID={`pay-preview-token-${x.symbol || x.mint}`}
                >
                  <Ionicons
                    color={on ? colors.acc : colors.mut}
                    name={on ? 'radio-button-on' : 'radio-button-off'}
                    size={18}
                  />
                  <PayUiTokenIcon image={x.image} size={28} symbol={x.symbol} />
                  <View className="flex-1">
                    <Text className="font-sans text-sm font-bold text-neutral-900 dark:text-white">
                      {x.symbol || ellipsify(x.mint, 4)}
                    </Text>
                    <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400" numberOfLines={1}>
                      {compactAmount(x.amount)}
                    </Text>
                  </View>
                  <Text className="font-sans text-sm font-semibold text-neutral-700 dark:text-neutral-200">
                    {toLocal(x.value_usd, cur, rates.data) ?? '—'}
                  </Text>
                </Pressable>
              )
            })}
          </View>
        </>
      )}
      <DentroUiAttribution />
    </View>
  )
}
