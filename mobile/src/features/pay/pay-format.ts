import type { Currency, UsdcRates, WalletToken } from '@/api/types'
import { fiat } from '@/features/catalog/money'

/** USD amount in the viewer's currency, via CoinGecko USDC rates (1 USD ≈ 1 USDC). */
export function toLocal(usd: number | null | undefined, cur: Currency, rates?: UsdcRates) {
  if (usd == null) return null
  if (cur === 'USD') return fiat(usd, 'USD')
  const perUsdc = rates?.usdc[cur.toLowerCase() as 'eur' | 'gbp' | 'aed']
  const usdPerUsdc = rates?.usdc.usd
  return perUsdc && usdPerUsdc ? fiat((usd / usdPerUsdc) * perUsdc, cur) : null
}

/** Unit price: keeps 3 significant digits for tiny prices ($0.00000189). */
export function unitPrice(usd: number | null | undefined) {
  if (usd == null) return null
  if (usd >= 1) return `$${usd.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 })}`
  if (usd >= 0.01) return `$${usd.toFixed(4)}`
  return `$${usd.toPrecision(3)}`
}

/** $1.2B, $3.4M, $25K, $812. */
export function compactUsd(usd: number | null | undefined) {
  if (usd == null) return null
  const a = Math.abs(usd)
  if (a >= 1e9) return `$${(usd / 1e9).toFixed(1)}B`
  if (a >= 1e6) return `$${(usd / 1e6).toFixed(1)}M`
  if (a >= 1e3) return `$${(usd / 1e3).toFixed(a >= 1e5 ? 0 : 1)}K`
  return `$${Math.round(usd)}`
}

export function compactAmount(n: number) {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`
  if (n >= 1e3) return n.toLocaleString('en-US', { maximumFractionDigits: 0 })
  return n.toLocaleString('en-US', { maximumFractionDigits: n >= 1 ? 2 : 6 })
}

export function change24h(t: WalletToken) {
  const c = t.change_24h_pct
  if (c == null || !Number.isFinite(c)) return null
  return { text: `${c >= 0 ? '▲' : '▼'} ${Math.abs(c).toFixed(1)}%`, up: c >= 0 }
}

export const CAN_PAY = new Set(['usdc', 'ok'])

export function chip(t: WalletToken) {
  if (t.status === 'usdc')
    return { text: 'Ready', cls: 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300' }
  if (t.status === 'ok')
    return { text: 'Can pay', cls: 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300' }
  if (t.status === 'not_enough')
    return { text: 'Not enough', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' }
  if (t.status === 'over_beta_limit')
    return { text: 'Beta limit', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' }
  if (t.status === 'low_liquidity')
    return { text: 'Low liquidity', cls: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300' }
  if (t.status === 'unreliable')
    return { text: 'Price mismatch', cls: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300' }
  if (t.status === 'no_price')
    return { text: 'No price', cls: 'bg-neutral-200 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300' }
  return { text: "Can't check", cls: 'bg-neutral-200 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300' }
}

export function sourceLabel(t: WalletToken) {
  if (t.price_source === 'stable') return 'Stablecoin'
  if (t.price_source === 'coingecko') return 'CoinGecko price'
  if (t.price_source === 'coingecko_onchain' || t.price_source === 'geckoterminal') return 'CoinGecko on-chain price'
  return null
}
