import { useStore } from '@nanostores/react'
import { useQuery } from '@tanstack/react-query'
import { atom } from 'nanostores'
import { createMMKV } from 'react-native-mmkv'

import { api } from '@/api/client'
import { livePrice } from '@/features/catalog/live-price'
import type { Currency, Listing, UsdcRates } from '@/api/types'
import { locale, tk } from '@/i18n/i18n'

export const CURRENCIES: Currency[] = ['USD', 'EUR', 'GBP', 'AED']
/** Names for the currency choice (onboarding + Settings). Translated where shown. */
export const CURRENCY_NAME: Record<Currency, string> = {
  USD: tk('US dollar'),
  EUR: tk('Euro'),
  GBP: tk('British pound'),
  AED: tk('UAE dirham'),
}
const SYMBOL: Record<Currency, string> = { USD: '$', EUR: '€', GBP: '£', AED: 'AED ' }

const prefs = createMMKV({ id: 'dentro-prefs' })
const saved = prefs.getString('currency') as Currency | undefined
export const $currency = atom<Currency>(saved && CURRENCIES.includes(saved) ? saved : 'USD')

export function setCurrency(c: Currency) {
  prefs.set('currency', c)
  $currency.set(c)
}

export function useCurrency() {
  return useStore($currency)
}

/** CoinGecko USDC rates via the Dentro API (cached 30 s server-side). */
export function useRates() {
  return useQuery({ queryKey: ['dentro', 'rates'], queryFn: api.rates, staleTime: 30_000 })
}

/** Number with a fixed count of decimals in the app language: 1,841.00 (EN) / 1.841,00 (ES). */
export function num(amount: number, digits = 2) {
  return amount.toLocaleString(locale(), { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

export function fiat(amount: number, cur: Currency) {
  return `${SYMBOL[cur]}${num(amount)}`
}

export function usdc(amount: number) {
  return `${num(amount)} USDC`
}

/**
 * Price line of a listing: the seller's own currency price when it matches the viewer's currency,
 * otherwise the USDC price converted with CoinGecko rates.
 */
export function localPrice(
  l: Pick<Listing, 'price_usdc' | 'price_fiat' | 'currency'>,
  cur: Currency,
  rates?: UsdcRates,
) {
  if (l.currency === cur && l.price_fiat != null) return fiat(l.price_fiat, cur)
  if (cur === 'USD' && !rates) return fiat(l.price_usdc, 'USD')
  const r = rates?.usdc[cur.toLowerCase() as 'usd' | 'eur' | 'gbp' | 'aed']
  return r ? fiat(livePrice(l, rates?.usdc) * r, cur) : null
}
