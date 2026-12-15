import type { Currency, UsdcRates, WalletToken } from '@/api/types'
import { fiat } from '@/features/catalog/money'
import { locale, t } from '@/i18n/i18n'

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
  if (usd >= 1) return `$${usd.toLocaleString(locale(), { maximumFractionDigits: 2, minimumFractionDigits: 2 })}`
  if (usd >= 0.01) return `$${usd.toFixed(4)}`
  if (usd >= 0.001 || usd <= 0) return `$${usd.toPrecision(3)}`
  // $0.0000189 → $0.0₄189 (count of zeros as a subscript, as on GeckoTerminal), so it fits on one line.
  const zeros = -Math.floor(Math.log10(usd)) - 1
  const digits = Math.round(usd * 10 ** (zeros + 3))
  const sub = String(zeros).replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[Number(d)])
  return `$0.0${sub}${String(Math.min(digits, 999)).replace(/0+$/, '') || '0'}`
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

/** 8.35T, 9.00M (9,00M in Spanish), 12,345, 0.4471. */
export function compactAmount(n: number) {
  const two = (x: number) => x.toLocaleString(locale(), { maximumFractionDigits: 2, minimumFractionDigits: 2 })
  if (n >= 1e12) return `${two(n / 1e12)}T`
  if (n >= 1e9) return `${two(n / 1e9)}B`
  if (n >= 1e6) return `${two(n / 1e6)}M`
  if (n >= 1e3) return n.toLocaleString(locale(), { maximumFractionDigits: 0 })
  return n.toLocaleString(locale(), { maximumFractionDigits: n >= 1 ? 2 : 6 })
}

export function change24h(tok: WalletToken) {
  const c = tok.change_24h_pct
  if (c == null || !Number.isFinite(c)) return null
  return {
    text: `${c >= 0 ? '▲' : '▼'} ${Math.abs(c).toLocaleString(locale(), { maximumFractionDigits: 1, minimumFractionDigits: 1 })}%`,
    up: c >= 0,
  }
}

export { CAN_PAY } from '@/features/pay/pay-estimate'

export function chip(tok: WalletToken) {
  if (tok.status === 'usdc')
    return { text: t('Ready'), cls: 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300' }
  if (tok.status === 'ok')
    return { text: t('Can pay'), cls: 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300' }
  if (tok.status === 'not_enough')
    return { text: t('Not enough'), cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' }
  if (tok.status === 'over_beta_limit')
    return { text: t('Beta limit'), cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' }
  if (tok.status === 'low_liquidity')
    return { text: t('Low liquidity'), cls: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300' }
  if (tok.status === 'unreliable')
    return { text: t('Price mismatch'), cls: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300' }
  if (tok.status === 'no_price')
    return { text: t('No price'), cls: 'bg-neutral-200 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300' }
  return { text: t("Can't check"), cls: 'bg-neutral-200 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300' }
}

/**
 * The number behind the chip, or nothing (text diet #56). Built here so it's translated: the server's `reason` is an
 * English sentence. The amount includes the swap margin, as on the server.
 */
export function detail(tok: WalletToken) {
  const sym = tok.symbol || '?'
  if (tok.status === 'ok' && tok.estimate_in != null) return `≈ ${compactAmount(tok.estimate_in)} ${sym}`
  if (tok.status === 'not_enough' && tok.estimate_in != null)
    return t('Needs ≈ {amount} {symbol}', { amount: compactAmount(tok.estimate_in), symbol: sym })
  if (tok.status === 'unreliable' && tok.onchain_price_usd && tok.aggregated_price_usd)
    return t('DEX vs CoinGecko: {pct}%', {
      pct: Math.round((Math.abs(tok.onchain_price_usd - tok.aggregated_price_usd) / tok.aggregated_price_usd) * 100),
    })
  return null
}

export function sourceLabel(tok: WalletToken) {
  if (tok.price_source === 'stable') return t('Stablecoin')
  if (tok.price_source === 'coingecko') return t('CoinGecko price')
  if (tok.price_source === 'coingecko_onchain' || tok.price_source === 'geckoterminal')
    return t('CoinGecko on-chain price')
  return null
}
