// Pure helpers for "pay with a token" previews (feedback Redox 15-dic, points 5 and 8). No imports, so
// scripts/test-pay-estimate.mjs can run it offline with `npm test`.

/** Statuses from sides-app /api/pay?tokens=1 that can pay: USDC already held, or a token that passes every rule. */
export const CAN_PAY = new Set(['usdc', 'ok'])

/** A public exchange hot wallet on Solana mainnet (read-only): store screenshots and the "Example wallet" button. */
export const EXAMPLE_ADDRESS = '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM'

/** Refetch of /api/pay?tokens=1 while a preview is on screen (server caches 15 s; CoinGecko keyless limits). */
export const PREVIEW_REFETCH_MS = 12_000

type PayToken = { mint: string; amount: number; status: string; value_usd: number | null; price_usd: number | null }

/** Held tokens that can pay, most valuable first (USDC first on a tie). */
export function payableTokens<T extends PayToken>(tokens: readonly T[] | null | undefined): T[] {
  return (tokens ?? [])
    .filter((x) => x.amount > 0 && CAN_PAY.has(x.status))
    .sort(
      (a, b) => (b.value_usd ?? 0) - (a.value_usd ?? 0) || Number(b.status === 'usdc') - Number(a.status === 'usdc'),
    )
}

/**
 * Tokens needed to end with `needUsdc` USDC, at the last price, plus the swap margin (same formula as the server's
 * estimate_in: need / price × (1 + slippage)). USDC pays 1:1. Null when there is no usable price.
 */
export function estimateIn(
  needUsdc: number,
  tok: { status: string; price_usd: number | null },
  slippageBps = 100,
): number | null {
  if (!(needUsdc > 0)) return null
  if (tok.status === 'usdc') return needUsdc
  const p = tok.price_usd
  if (p == null || !Number.isFinite(p) || p <= 0) return null
  return (needUsdc / p) * (1 + slippageBps / 10_000)
}

/** Whole seconds since the last fetch (never negative, 0 when unknown). */
export function secondsAgo(updatedAt: number, now: number): number {
  if (!updatedAt || !Number.isFinite(updatedAt)) return 0
  return Math.max(0, Math.floor((now - updatedAt) / 1000))
}

/** Keeps the picked token while it can still pay; otherwise the first one (or null). */
export function pickToken<T extends { mint: string }>(list: readonly T[], picked: string | null): T | null {
  return list.find((x) => x.mint === picked) ?? list[0] ?? null
}
