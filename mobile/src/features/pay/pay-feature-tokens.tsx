import { useQuery } from '@tanstack/react-query'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Input } from 'heroui-native/input'
import { useState } from 'react'
import { Image, Pressable, Text, View } from 'react-native'

import { api } from '@/api/client'
import type { Currency, UsdcRates, WalletToken, WalletTokens } from '@/api/types'
import { useCurrency, useRates } from '@/features/catalog/money'
import { DentroUiAttribution } from '@/features/dentro/dentro-ui-attribution'
import { DentroUiEmptyState, DentroUiErrorState } from '@/features/dentro/dentro-ui-error-state'
import { MarketUiCurrencyPicker } from '@/features/market/market-ui-currency-picker'
import {
  CAN_PAY,
  change24h,
  chip,
  compactAmount,
  compactUsd,
  sourceLabel,
  toLocal,
  unitPrice,
} from '@/features/pay/pay-format'
import { useSession } from '@/features/session/use-session'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'
import { ellipsify } from '@/features/wallet/util/ellipsify'

// A public exchange hot wallet on Solana mainnet: lots of tokens, some that can pay and some that can't. Read-only.
const EXAMPLE_ADDRESS = '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM'
const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

function Metric({ label, value, cls }: { label: string; value: string; cls?: string }) {
  return (
    <View className="min-w-[72px] flex-1 rounded-lg bg-neutral-100 px-2 py-1.5 dark:bg-neutral-900">
      <Text className="font-sans text-[10px] uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
        {label}
      </Text>
      <Text className={cls ?? 'font-sans text-sm font-semibold text-neutral-900 dark:text-white'}>{value}</Text>
    </View>
  )
}

function TokenCard({ t, cur, rates }: { t: WalletToken; cur: Currency; rates?: UsdcRates }) {
  const c = chip(t)
  const ch = change24h(t)
  const value = toLocal(t.value_usd, cur, rates)
  const blocked = !CAN_PAY.has(t.status)
  const src = sourceLabel(t)
  return (
    <Card className="gap-2 p-3">
      <View className="flex-row items-center gap-3">
        {t.image ? (
          <Image
            source={{ uri: t.image }}
            style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#20202a' }}
          />
        ) : (
          <View className="h-9 w-9 items-center justify-center rounded-full bg-neutral-200 dark:bg-neutral-800">
            <Text className="font-bold text-neutral-700 dark:text-neutral-200">
              {(t.symbol || '?').slice(0, 1).toUpperCase()}
            </Text>
          </View>
        )}
        <View className="flex-1">
          <View className="flex-row flex-wrap items-center gap-2">
            <Text className="font-sans text-base font-bold text-neutral-900 dark:text-white">
              {t.symbol || ellipsify(t.mint, 4)}
            </Text>
            <Text className={`font-sans overflow-hidden rounded-full px-2 py-0.5 text-[11px] font-semibold ${c.cls}`}>
              {c.text}
            </Text>
          </View>
          <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400" numberOfLines={1}>
            {compactAmount(t.amount)} {t.name || t.symbol || ''}
          </Text>
        </View>
        <Text className="font-sans text-base font-bold text-neutral-900 dark:text-white">{value ?? '—'}</Text>
      </View>
      {t.status !== 'usdc' && t.price_usd != null ? (
        <View className="flex-row flex-wrap gap-2">
          <Metric label="Price" value={unitPrice(t.price_usd) ?? '—'} />
          {ch ? (
            <Metric
              cls={`text-sm font-semibold ${ch.up ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400'}`}
              label="24 h"
              value={ch.text}
            />
          ) : null}
          {t.liquidity_usd != null ? <Metric label="Liquidity" value={compactUsd(t.liquidity_usd) ?? '—'} /> : null}
          {t.volume_24h_usd != null ? <Metric label="24 h volume" value={compactUsd(t.volume_24h_usd) ?? '—'} /> : null}
        </View>
      ) : null}
      <Text
        className={
          blocked
            ? 'font-sans text-xs text-red-700 dark:text-red-300'
            : 'font-sans text-xs text-neutral-600 dark:text-neutral-300'
        }
      >
        {blocked ? `Why not: ${t.reason}` : t.reason}
      </Text>
      {src || t.pool ? (
        <Text className="font-sans text-[11px] text-neutral-400" numberOfLines={1}>
          {[src, t.pool ? `deepest pool ${t.pool.name} (${compactUsd(t.pool.liquidity_usd)})` : null]
            .filter(Boolean)
            .join(' · ')}
        </Text>
      ) : null}
    </Card>
  )
}

function Rules({ rules }: { rules: WalletTokens['rules'] }) {
  const [open, setOpen] = useState(false)
  const pct = (x?: number) => (x == null ? '?' : `${Math.round(x * 100)}%`)
  return (
    <Card className="gap-2 p-4">
      <Pressable accessibilityRole="button" onPress={() => setOpen(!open)}>
        <Text className="font-sans text-sm font-semibold text-neutral-900 dark:text-white">
          {open ? '▾' : '▸'} How Dentro decides with CoinGecko data
        </Text>
      </Pressable>
      {open ? (
        <View className="gap-1">
          {[
            'CoinGecko must price the token (aggregated price, or on-chain price from its DEX data).',
            `DEX price and CoinGecko price must agree within ${pct(rules.maxPriceGap)}.`,
            `At least ${compactUsd(rules.minLiquidityUsd)} of liquidity and ${compactUsd(rules.minVolume24hUsd)} traded in 24 h.`,
            `The payment must be under ${pct(rules.maxShareOfPool)} of the deepest pool, so the swap doesn't move the price.`,
            `A ${(rules.slippageBps ?? 100) / 100}% margin is added; SOL keeps ${rules.solReserve ?? 0.01} SOL for fees.`,
          ].map((r) => (
            <Text key={r} className="font-sans text-xs text-neutral-600 dark:text-neutral-300">
              • {r}
            </Text>
          ))}
        </View>
      ) : null}
    </Card>
  )
}

// "What can pay": every token of a wallet, valued by CoinGecko through /api/pay, with price, 24 h change, liquidity
// and the reason each can or can't pay. Read-only. This data is from Solana MAINNET (real balances), unlike payments
// in the test app (devnet).
export function PayFeatureTokens({ need, example = false }: { need: number; example?: boolean }) {
  const { address: connected, wallet } = useSession()
  const cur = useCurrency()
  const rates = useRates()
  const [other, setOther] = useState<string | null>(example ? EXAMPLE_ADDRESS : null)
  const [typed, setTyped] = useState('')
  const address = other ?? connected
  const q = useQuery({
    enabled: !!address,
    queryKey: ['dentro', 'tokens', address, need],
    queryFn: () => api.walletTokens(address as string, need),
    staleTime: 15_000,
  })
  const list = (q.data?.tokens ?? []).filter((t) => t.amount > 0)
  const payable = list.filter((t) => CAN_PAY.has(t.status))
  const blocked = list.length - payable.length
  const total = list.reduce((a, t) => a + (t.value_usd ?? 0), 0)
  const validTyped = BASE58.test(typed.trim())

  return (
    <ShellUiPage onRefresh={address ? () => void q.refetch() : undefined} refreshing={q.isRefetching}>
      <View className="gap-2 pt-2">
        <Text className="font-display text-3xl text-neutral-900 dark:text-white">What can pay</Text>
        <Text className="font-sans text-sm text-neutral-600 dark:text-neutral-300">
          {`Every token in a Solana wallet, valued live by CoinGecko: price, 24 h change and liquidity decide which ones could pay a ${need.toFixed(2)} USDC ticket, and why the others can't.`}
        </Text>
        <MarketUiCurrencyPicker />
      </View>

      <View className="gap-2">
        <View className="flex-row flex-wrap gap-2">
          {connected ? (
            <Button size="sm" variant={other ? 'outline' : 'primary'} onPress={() => setOther(null)}>
              {`My wallet ${ellipsify(connected, 4)}`}
            </Button>
          ) : null}
          <Button
            size="sm"
            variant={other === EXAMPLE_ADDRESS ? 'primary' : 'outline'}
            onPress={() => setOther(EXAMPLE_ADDRESS)}
          >
            Example wallet
          </Button>
        </View>
        <View className="flex-row items-center gap-2">
          <View className="flex-1">
            <Input
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={setTyped}
              placeholder="Or paste any Solana address"
              value={typed}
            />
          </View>
          <Button isDisabled={!validTyped} size="sm" onPress={() => setOther(typed.trim())}>
            Check
          </Button>
        </View>
        <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">
          Read-only, Solana mainnet. Payments in this test app use devnet test USDC; on the main app these tokens are
          swapped to USDC at checkout.
        </Text>
      </View>

      {!address ? (
        <DentroUiEmptyState
          icon="wallet-outline"
          text="Connect your wallet to value your own tokens, or try the example wallet above."
          title="Which of your tokens could pay?"
        >
          <WalletUiConnectButton connect={wallet.connect} size="sm">
            Connect wallet
          </WalletUiConnectButton>
        </DentroUiEmptyState>
      ) : q.isLoading ? (
        <Text className="font-sans text-sm text-neutral-500">
          Reading {ellipsify(address)} on mainnet and asking CoinGecko...
        </Text>
      ) : q.isError ? (
        <DentroUiErrorState
          error={q.error}
          onRetry={() => void q.refetch()}
          retrying={q.isFetching}
          title="Couldn't read this wallet"
        />
      ) : !list.length ? (
        <DentroUiEmptyState
          icon="file-tray-outline"
          text="This wallet has no tokens on Solana mainnet (a fresh devnet test wallet usually doesn't). Try the example wallet to see how CoinGecko data is used."
          title="No tokens on mainnet"
        >
          <Button size="sm" variant="outline" onPress={() => setOther(EXAMPLE_ADDRESS)}>
            Show the example wallet
          </Button>
        </DentroUiEmptyState>
      ) : (
        <>
          <Card className="gap-1 p-4">
            <Card.Body className="gap-2">
              <Text className="font-sans text-xs uppercase tracking-wide text-neutral-500">
                {other ? (other === EXAMPLE_ADDRESS ? 'Example wallet' : ellipsify(other, 6)) : 'Your wallet'} · total
                value
              </Text>
              <Text className="font-sans text-3xl font-bold text-neutral-900 dark:text-white">
                {toLocal(total, cur, rates.data) ?? '—'}
              </Text>
              <View className="flex-row gap-2">
                <Metric
                  cls="text-lg font-bold text-green-700 dark:text-green-400"
                  label="Can pay"
                  value={`${payable.length}`}
                />
                <Metric cls="text-lg font-bold text-red-700 dark:text-red-400" label="Blocked" value={`${blocked}`} />
                <Metric label="Priced" value={`${list.filter((t) => t.value_usd != null).length}/${list.length}`} />
              </View>
              <Text className="font-sans text-sm font-semibold text-neutral-800 dark:text-neutral-200">
                {payable.length
                  ? `You can pay ${need.toFixed(2)} USDC with ${payable
                      .slice(0, 3)
                      .map((t) => t.symbol || '?')
                      .join(', ')}${payable.length > 3 ? ` and ${payable.length - 3} more` : ''}.`
                  : 'None of these can pay right now: see why under each token.'}
              </Text>
            </Card.Body>
          </Card>
          {q.data?.rules ? <Rules rules={q.data.rules} /> : null}
          {list.map((t) => (
            <TokenCard key={t.mint} cur={cur} rates={rates.data} t={t} />
          ))}
          {q.data?.hidden ? (
            <Text className="font-sans text-xs text-neutral-500">+ {q.data.hidden} more tokens not shown</Text>
          ) : null}
          <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">
            Read-only: Dentro never moves these tokens unless you approve a payment.
          </Text>
        </>
      )}
      <DentroUiAttribution extra="On-chain data by GeckoTerminal" />
    </ShellUiPage>
  )
}
