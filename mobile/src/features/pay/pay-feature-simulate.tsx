import { useMutation } from '@tanstack/react-query'
import { Button } from 'heroui-native/button'
import { Text, View } from 'react-native'

import { IS_MAINNET } from '@/api/config'
import { api } from '@/api/client'
import type { WalletToken } from '@/api/types'
import { num } from '@/features/catalog/money'
import { errorText } from '@/features/dentro/dentro-errors'
import { DentroUiChip } from '@/features/dentro/dentro-ui-kit'
import { compactAmount } from '@/features/pay/pay-format'
import { locale, useT } from '@/i18n/i18n'

const pct = (x: number) => `${(x * 100).toLocaleString(locale(), { maximumFractionDigits: 2 })}%`

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row justify-between gap-3">
      <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">{label}</Text>
      <Text className="flex-1 text-right font-sans text-xs font-semibold text-neutral-900 dark:text-white">
        {value}
      </Text>
    </View>
  )
}

/**
 * Papito 69485b1f: "pay with another token" as a SIMULATION. How much of the token covers the ticket (CoinGecko price +
 * margin) and, on "Simulate", the read-only Jupiter quote of /api/pay?quote=1 (route, amount, slippage). Nothing is
 * signed or sent: the real swap stays a mainnet feature of the web app, payments here are devnet USDC.
 */
export function PayFeatureSimulate({
  tok,
  need,
  slippageBps,
}: {
  tok: WalletToken
  need: number
  slippageBps: number
}) {
  const t = useT()
  const sym = tok.symbol || '?'
  const sim = useMutation({ mutationFn: () => api.payQuote(tok.mint, need) })
  const covers = tok.estimate_in ?? (tok.price_usd ? (need / tok.price_usd) * (1 + slippageBps / 10_000) : null)
  const r = sim.data?.quote
  return (
    <View className="gap-2 rounded-lg bg-neutral-100 p-3 dark:bg-neutral-900">
      <Text className="font-sans text-sm text-neutral-800 dark:text-neutral-200">
        {covers != null
          ? t('≈ {amount} {symbol} = {need} USDC', { amount: compactAmount(covers), symbol: sym, need: num(need) })
          : t('No price')}
      </Text>
      <Text className="font-sans text-[11px] text-neutral-500 dark:text-neutral-400">
        {t('CoinGecko price · +{margin}% margin', { margin: slippageBps / 100 })}
      </Text>
      <Button isDisabled={sim.isPending} size="sm" variant="outline" onPress={() => sim.mutate()}>
        {sim.isPending ? t('Simulating...') : t('Simulate')}
      </Button>
      {sim.isError ? (
        <Text className="font-sans text-xs text-red-700 dark:text-red-300">{errorText(sim.error)}</Text>
      ) : null}
      {r ? (
        <View className="gap-1.5">
          <DentroUiChip
            icon="flask-outline"
            label={IS_MAINNET ? t('Simulation · nothing signed') : t('Simulation · devnet · nothing signed')}
            tone="warn"
          />
          <Row label={t('Route')} value={r.route.length ? r.route.join(' → ') : '—'} />
          <Row label={t('You pay')} value={`${compactAmount(r.in_amount)} ${r.symbol || sym}`} />
          <Row label={t('Max')} value={`${compactAmount(r.in_max)} ${r.symbol || sym}`} />
          <Row label={t('You get')} value={`${num(r.usdc_out)} USDC`} />
          <Row label={t('Slippage')} value={pct(r.slippage_bps / 10_000)} />
          <Row label={t('Price impact')} value={pct(r.price_impact)} />
          {r.ok ? null : (
            <Text className="font-sans text-xs text-red-700 dark:text-red-300">
              {t('Too costly · try another token')}
            </Text>
          )}
        </View>
      ) : null}
    </View>
  )
}
