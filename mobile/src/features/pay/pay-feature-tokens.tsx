import { useQuery } from '@tanstack/react-query'
import { Card } from 'heroui-native/card'
import { Image, Text, View } from 'react-native'

import { api } from '@/api/client'
import type { Currency, UsdcRates, WalletToken } from '@/api/types'
import { fiat, useCurrency, useRates } from '@/features/catalog/money'
import { errorText } from '@/features/dentro/dentro-errors'
import { DentroUiAttribution } from '@/features/dentro/dentro-ui-attribution'
import { MarketUiCurrencyPicker } from '@/features/market/market-ui-currency-picker'
import { useSession } from '@/features/session/use-session'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'
import { ellipsify } from '@/features/wallet/util/ellipsify'

const CAN_PAY = new Set(['usdc', 'ok'])

function toLocal(usd: number | null, cur: Currency, rates?: UsdcRates) {
  if (usd == null) return null
  if (cur === 'USD') return fiat(usd, 'USD')
  const perUsdc = rates?.usdc[cur.toLowerCase() as 'eur' | 'gbp' | 'aed']
  const usdPerUsdc = rates?.usdc.usd
  return perUsdc && usdPerUsdc ? fiat((usd / usdPerUsdc) * perUsdc, cur) : null
}

function chip(t: WalletToken) {
  if (t.status === 'usdc') return { text: '✓ Ready', cls: 'text-green-700 dark:text-green-400' }
  if (t.status === 'ok') return { text: '✓ Can pay', cls: 'text-green-700 dark:text-green-400' }
  if (t.status === 'not_enough') return { text: 'Not enough', cls: 'text-amber-700 dark:text-amber-400' }
  if (t.status === 'over_beta_limit') return { text: 'Beta limit', cls: 'text-amber-700 dark:text-amber-400' }
  return { text: "Can't use", cls: 'text-red-700 dark:text-red-400' }
}

// "What can pay": every token of the connected wallet, valued by CoinGecko through /api/pay, with the reason each can or
// can't pay. Read-only. This data is from Solana MAINNET (real balances), unlike payments in the test app (devnet).
export function PayFeatureTokens({ need }: { need: number }) {
  const { address, wallet } = useSession()
  const cur = useCurrency()
  const rates = useRates()
  const q = useQuery({
    enabled: !!address,
    queryKey: ['dentro', 'tokens', address, need],
    queryFn: () => api.walletTokens(address as string, need),
    staleTime: 15_000,
  })
  const list = (q.data?.tokens ?? []).filter((t) => t.amount > 0)
  const payable = list.filter((t) => CAN_PAY.has(t.status))
  const total = list.reduce((a, t) => a + (t.value_usd ?? 0), 0)

  return (
    <ShellUiPage>
      <View className="gap-2 pt-2">
        <Text className="text-2xl font-bold text-neutral-900 dark:text-white">What can pay</Text>
        <View className="rounded-xl bg-amber-100 p-3 dark:bg-amber-900">
          <Text className="text-sm text-amber-900 dark:text-amber-100">
            These are your real tokens on Solana mainnet, read-only. Payments in this test app use devnet test USDC, so
            this view shows which tokens could pay on the main app (swapped to USDC at checkout).
          </Text>
        </View>
        <MarketUiCurrencyPicker />
      </View>
      {!address ? (
        <WalletUiConnectButton connect={wallet.connect}>Connect wallet</WalletUiConnectButton>
      ) : q.isLoading ? (
        <Text className="text-sm text-neutral-500">Reading {ellipsify(address)} on mainnet...</Text>
      ) : q.isError ? (
        <Text className="text-sm text-red-600">Couldn&apos;t read your wallet right now. {errorText(q.error)}</Text>
      ) : (
        <>
          <Card className="gap-1 p-4">
            <Card.Body className="gap-1">
              <Text className="text-3xl font-bold text-neutral-900 dark:text-white">
                {toLocal(total, cur, rates.data) ?? '—'}
              </Text>
              <Text className="text-sm text-neutral-600 dark:text-neutral-300">
                {list.length
                  ? `Total value of ${list.filter((t) => t.value_usd != null).length} of ${list.length} tokens, priced by CoinGecko.`
                  : 'No tokens on Solana mainnet yet.'}
              </Text>
              {list.length ? (
                <Text className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">
                  {payable.length
                    ? `You can pay ${need.toFixed(2)} USDC with ${payable
                        .slice(0, 3)
                        .map((t) => t.symbol || '?')
                        .join(', ')}${payable.length > 3 ? ` and ${payable.length - 3} more` : ''}.`
                    : 'None of these can pay right now (no price, too little liquidity or too small).'}
                </Text>
              ) : null}
            </Card.Body>
          </Card>
          {list.map((t) => {
            const c = chip(t)
            const v = toLocal(t.value_usd, cur, rates.data)
            return (
              <Card key={t.mint} className="gap-1 p-3">
                <View className="flex-row items-center gap-3">
                  {t.image ? (
                    <Image source={{ uri: t.image }} style={{ width: 32, height: 32, borderRadius: 16 }} />
                  ) : (
                    <View className="h-8 w-8 items-center justify-center rounded-full bg-neutral-200 dark:bg-neutral-800">
                      <Text className="font-bold text-neutral-700 dark:text-neutral-200">
                        {(t.symbol || '?').slice(0, 1).toUpperCase()}
                      </Text>
                    </View>
                  )}
                  <View className="flex-1">
                    <Text className="font-bold text-neutral-900 dark:text-white">
                      {t.symbol || ellipsify(t.mint, 4)} <Text className={c.cls}>{c.text}</Text>
                    </Text>
                    <Text className="text-xs text-neutral-500 dark:text-neutral-400">{t.reason}</Text>
                  </View>
                  <View className="items-end">
                    <Text className="text-sm font-semibold text-neutral-900 dark:text-white">{v ?? 'No price'}</Text>
                    <Text className="text-xs text-neutral-500">{t.amount.toLocaleString('en-US')}</Text>
                  </View>
                </View>
              </Card>
            )
          })}
          {q.data?.hidden ? (
            <Text className="text-xs text-neutral-500">+ {q.data.hidden} more without a usable price</Text>
          ) : null}
          <Text className="text-xs text-neutral-500 dark:text-neutral-400">
            Read-only: Dentro never moves these tokens unless you approve a payment.
          </Text>
        </>
      )}
      <DentroUiAttribution extra="On-chain data by GeckoTerminal" />
    </ShellUiPage>
  )
}
