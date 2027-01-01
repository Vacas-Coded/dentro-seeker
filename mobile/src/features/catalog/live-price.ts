// USDC price of a listing right now. A listing priced in EUR, GBP… keeps in `price_usdc` the conversion of the day it was
// published, but the server converts again when somebody buys (sides-app api/orders.js), so that is what the buyer must see.
// No imports: scripts/test-tx-guard.mjs runs it with plain Node.
type Priced = { price_usdc: number; price_fiat: number | null; currency: string | null }

export function livePrice(l: Priced, usdcRates?: Record<string, number> | null): number {
  const rate = l.currency ? usdcRates?.[l.currency.toLowerCase()] : undefined
  if (!rate || !(rate > 0) || l.price_fiat == null || !(l.price_fiat > 0)) return l.price_usdc
  return Math.round((l.price_fiat / rate) * 100) / 100
}

/** Room for the rate moving between the screen and the purchase; over it the app asks to reload instead of paying. */
export const FIAT_SLACK = 0.02
