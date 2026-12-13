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
import { useT } from '@/i18n/i18n'

// A public exchange hot wallet on Solana mainnet: lots of tokens, some that can pay and some that can't. Read-only.
const EXAMPLE_ADDRESS = '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM'
const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

function Metric({ label, value, cls }: { label: string; value: string; cls?: string }) {
  return (
    <View className="min-w-[72px] flex-1 rounded-lg bg-neutral-100 px-2 py-1.5 dark:bg-neutral-900">
      <Text className="font-sans text-[10px] uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
        {label}
      </Text>
      <Text
        adjustsFontSizeToFit
        className={cls ?? 'font-sans text-sm font-semibold text-neutral-900 dark:text-white'}
        numberOfLines={1}
      >
        {value}
      </Text>
    </View>
  )
}

function TokenCard({ tok, cur, rates }: { tok: WalletToken; cur: Currency; rates?: UsdcRates }) {
  const t = useT()
  const c = chip(tok)
  const ch = change24h(tok)
  const value = toLocal(tok.value_usd, cur, rates)
  const blocked = !CAN_PAY.has(tok.status)
  const src = sourceLabel(tok)
  return (
    <Card className="gap-2 p-3">
      <View className="flex-row items-center gap-3">
        {tok.image ? (
          <Image
            source={{ uri: tok.image }}
            style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#20202a' }}
          />
        ) : (
          <View className="h-9 w-9 items-center justify-center rounded-full bg-neutral-200 dark:bg-neutral-800">
            <Text className="font-bold text-neutral-700 dark:text-neutral-200">
              {(tok.symbol || '?').slice(0, 1).toUpperCase()}
            </Text>
          </View>
        )}
        <View className="flex-1">
          <View className="flex-row flex-wrap items-center gap-2">
            <Text className="font-sans text-base font-bold text-neutral-900 dark:text-white">
              {tok.symbol || ellipsify(tok.mint, 4)}
            </Text>
            <Text className={`font-sans overflow-hidden rounded-full px-2 py-0.5 text-[11px] font-semibold ${c.cls}`}>
              {c.text}
            </Text>
          </View>
          <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400" numberOfLines={1}>
            {compactAmount(tok.amount)} {tok.name || tok.symbol || ''}
          </Text>
        </View>
        {/* A blocked token's value is only on paper (no price, or a pool too thin to sell into): shown muted. */}
        <View className="items-end">
          <Text
            className={
              blocked && value
                ? 'font-sans text-base font-bold text-neutral-400 dark:text-neutral-500'
                : 'font-sans text-base font-bold text-neutral-900 dark:text-white'
            }
          >
            {value ?? '—'}
          </Text>
          {blocked && value ? <Text className="font-sans text-[10px] text-neutral-500">{t('on paper')}</Text> : null}
        </View>
      </View>
      {tok.status !== 'usdc' && tok.price_usd != null ? (
        <View className="flex-row flex-wrap gap-2">
          <Metric label={t('Price')} value={unitPrice(tok.price_usd) ?? '—'} />
          {ch ? (
            <Metric
              cls={`text-sm font-semibold ${ch.up ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400'}`}
              label={t('24 h')}
              value={ch.text}
            />
          ) : null}
          {tok.liquidity_usd != null ? (
            <Metric label={t('Liquidity')} value={compactUsd(tok.liquidity_usd) ?? '—'} />
          ) : null}
          {tok.volume_24h_usd != null ? (
            <Metric label={t('24 h volume')} value={compactUsd(tok.volume_24h_usd) ?? '—'} />
          ) : null}
        </View>
      ) : null}
      <Text
        className={
          blocked
            ? 'font-sans text-xs text-red-700 dark:text-red-300'
            : 'font-sans text-xs text-neutral-600 dark:text-neutral-300'
        }
      >
        {blocked ? t('Why not: {reason}', { reason: tok.reason }) : tok.reason}
      </Text>
      {src || tok.pool ? (
        <Text className="font-sans text-[11px] text-neutral-400" numberOfLines={1}>
          {[
            src,
            tok.pool
              ? t('deepest pool {name} ({liquidity})', {
                  name: tok.pool.name,
                  liquidity: compactUsd(tok.pool.liquidity_usd) ?? '?',
                })
              : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </Text>
      ) : null}
    </Card>
  )
}

function Rules({ rules }: { rules: WalletTokens['rules'] }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const pct = (x?: number) => (x == null ? '?' : `${Math.round(x * 100)}%`)
  return (
    <Card className="gap-2 p-4">
      <Pressable accessibilityRole="button" onPress={() => setOpen(!open)}>
        <Text className="font-sans text-sm font-semibold text-neutral-900 dark:text-white">
          {open ? '▾' : '▸'} {t('How Dentro decides with CoinGecko data')}
        </Text>
      </Pressable>
      {open ? (
        <View className="gap-1">
          {[
            t('CoinGecko must price the token (aggregated price, or on-chain price from its DEX data).'),
            t('DEX price and CoinGecko price must agree within {pct}.', { pct: pct(rules.maxPriceGap) }),
            t('At least {liquidity} of liquidity and {volume} traded in 24 h.', {
              liquidity: compactUsd(rules.minLiquidityUsd) ?? '?',
              volume: compactUsd(rules.minVolume24hUsd) ?? '?',
            }),
            t("The payment must be under {pct} of the deepest pool, so the swap doesn't move the price.", {
              pct: pct(rules.maxShareOfPool),
            }),
            t('A {margin}% margin is added; SOL keeps {reserve} SOL for fees.', {
              margin: (rules.slippageBps ?? 100) / 100,
              reserve: rules.solReserve ?? 0.01,
            }),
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
  const t = useT()
  const { address: connected, wallet } = useSession()
  const cur = useCurrency()
  const rates = useRates()
  const [other, setOther] = useState<string | null>(example ? EXAMPLE_ADDRESS : null)
  const [typed, setTyped] = useState('')
  const [showBlocked, setShowBlocked] = useState(false)
  const address = other ?? connected
  const q = useQuery({
    enabled: !!address,
    queryKey: ['dentro', 'tokens', address, need],
    queryFn: () => api.walletTokens(address as string, need),
    staleTime: 15_000,
  })
  const list = (q.data?.tokens ?? []).filter((x) => x.amount > 0)
  const payable = list.filter((x) => CAN_PAY.has(x.status))
  const blockedList = list.filter((x) => !CAN_PAY.has(x.status))
  const blocked = blockedList.length
  const total = list.reduce((a, x) => a + (x.value_usd ?? 0), 0)
  const paper = blockedList.reduce((a, x) => a + (x.value_usd ?? 0), 0)
  const validTyped = BASE58.test(typed.trim())

  return (
    <ShellUiPage onRefresh={address ? () => void q.refetch() : undefined} refreshing={q.isRefetching}>
      <View className="gap-2 pt-2">
        <Text className="font-sans text-sm text-neutral-600 dark:text-neutral-300">
          {t(
            "Every token in a Solana wallet, valued live by CoinGecko: price, 24 h change and liquidity decide which ones could pay a {need} USDC ticket, and why the others can't.",
            { need: need.toFixed(2) },
          )}
        </Text>
        <MarketUiCurrencyPicker />
      </View>

      <View className="gap-2">
        <View className="flex-row flex-wrap gap-2">
          {connected ? (
            <Button size="sm" variant={other ? 'outline' : 'primary'} onPress={() => setOther(null)}>
              {t('My wallet {address}', { address: ellipsify(connected, 4) })}
            </Button>
          ) : null}
          <Button
            size="sm"
            variant={other === EXAMPLE_ADDRESS ? 'primary' : 'outline'}
            onPress={() => setOther(EXAMPLE_ADDRESS)}
          >
            {t('Example wallet')}
          </Button>
        </View>
        <View className="flex-row items-center gap-2">
          <View className="flex-1">
            <Input
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={setTyped}
              placeholder={t('Or paste any Solana address')}
              value={typed}
            />
          </View>
          <Button isDisabled={!validTyped} size="sm" onPress={() => setOther(typed.trim())}>
            {t('Check')}
          </Button>
        </View>
        <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">
          {t(
            'Read-only, Solana mainnet. Payments in this test app use devnet test USDC; on the main app these tokens are swapped to USDC at checkout.',
          )}
        </Text>
      </View>

      {!address ? (
        <DentroUiEmptyState
          icon="wallet-outline"
          text={t('Connect your wallet to value your own tokens, or try the example wallet above.')}
          title={t('Which of your tokens could pay?')}
        >
          <WalletUiConnectButton connect={wallet.connect} size="sm">
            {t('Connect wallet')}
          </WalletUiConnectButton>
        </DentroUiEmptyState>
      ) : q.isLoading ? (
        <Text className="font-sans text-sm text-neutral-500">
          {t('Reading {address} on mainnet and asking CoinGecko...', { address: ellipsify(address) })}
        </Text>
      ) : q.isError ? (
        <DentroUiErrorState
          error={q.error}
          onRetry={() => void q.refetch()}
          retrying={q.isFetching}
          title={t("Couldn't read this wallet")}
        />
      ) : !list.length ? (
        <DentroUiEmptyState
          icon="file-tray-outline"
          text={t(
            "This wallet has no tokens on Solana mainnet (a fresh devnet test wallet usually doesn't). Try the example wallet to see how CoinGecko data is used.",
          )}
          title={t('No tokens on mainnet')}
        >
          <Button size="sm" variant="outline" onPress={() => setOther(EXAMPLE_ADDRESS)}>
            {t('Show the example wallet')}
          </Button>
        </DentroUiEmptyState>
      ) : (
        <>
          <Card className="gap-1 p-4">
            <Card.Body className="gap-2">
              <Text className="font-sans text-xs uppercase tracking-wide text-neutral-500">
                {t('{wallet} · total value', {
                  wallet: other
                    ? other === EXAMPLE_ADDRESS
                      ? t('Example wallet')
                      : ellipsify(other, 6)
                    : t('Your wallet'),
                })}
              </Text>
              <Text className="font-sans text-3xl font-bold text-neutral-900 dark:text-white">
                {toLocal(total, cur, rates.data) ?? '—'}
              </Text>
              {paper > 0 ? (
                <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">
                  {t("of which {value} only on paper: blocked tokens can't be sold at that price", {
                    value: toLocal(paper, cur, rates.data) ?? '—',
                  })}
                </Text>
              ) : null}
              <View className="flex-row gap-2">
                <Metric
                  cls="text-lg font-bold text-green-700 dark:text-green-400"
                  label={t('Can pay')}
                  value={`${payable.length}`}
                />
                <Metric
                  cls="text-lg font-bold text-red-700 dark:text-red-400"
                  label={t('Blocked')}
                  value={`${blocked}`}
                />
                <Metric
                  label={t('Priced')}
                  value={`${list.filter((x) => x.value_usd != null).length}/${list.length}`}
                />
              </View>
              <Text className="font-sans text-sm font-semibold text-neutral-800 dark:text-neutral-200">
                {payable.length
                  ? payable.length > 3
                    ? t('You can pay {need} USDC with {tokens} and {more} more.', {
                        need: need.toFixed(2),
                        tokens: payable
                          .slice(0, 3)
                          .map((x) => x.symbol || '?')
                          .join(', '),
                        more: payable.length - 3,
                      })
                    : t('You can pay {need} USDC with {tokens}.', {
                        need: need.toFixed(2),
                        tokens: payable.map((x) => x.symbol || '?').join(', '),
                      })
                  : t('None of these can pay right now: see why under each token.')}
              </Text>
            </Card.Body>
          </Card>
          {q.data?.rules ? <Rules rules={q.data.rules} /> : null}
          {payable.map((x) => (
            <TokenCard key={x.mint} cur={cur} rates={rates.data} tok={x} />
          ))}
          {/* Blocked tokens (mostly unpriced or $0-liquidity spam) stay folded so the ones that can pay come first. */}
          {blocked ? (
            <Button size="sm" variant="outline" onPress={() => setShowBlocked((v) => !v)}>
              {showBlocked
                ? t('Hide the {n} blocked tokens', { n: blocked })
                : t('Show the {n} blocked tokens', { n: blocked })}
            </Button>
          ) : null}
          {showBlocked ? blockedList.map((x) => <TokenCard key={x.mint} cur={cur} rates={rates.data} tok={x} />) : null}
          {q.data?.hidden ? (
            <Text className="font-sans text-xs text-neutral-500">
              {t('+ {n} more tokens not shown', { n: q.data.hidden })}
            </Text>
          ) : null}
          <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">
            {t('Read-only: Dentro never moves these tokens unless you approve a payment.')}
          </Text>
        </>
      )}
      <DentroUiAttribution extra="On-chain data by GeckoTerminal" />
    </ShellUiPage>
  )
}
