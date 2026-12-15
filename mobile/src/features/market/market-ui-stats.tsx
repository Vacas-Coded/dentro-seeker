import { Text, View } from 'react-native'

import type { MarketStatsBlock } from '@/api/client'
import type { Currency, UsdcRates } from '@/api/types'
import { localPrice, usdc } from '@/features/catalog/money'
import { DentroUiAvatar, DentroUiCard } from '@/features/dentro/dentro-ui-kit'
import { useT } from '@/i18n/i18n'

/** USDC amount in the viewer's currency (CoinGecko rates), USDC when there is no rate yet. */
function money(amount: number, cur: Currency, rates?: UsdcRates) {
  return localPrice({ price_usdc: amount, price_fiat: null, currency: cur }, cur, rates) ?? usdc(amount)
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: React.ReactNode }) {
  return (
    <View style={{ flexBasis: '46%', flexGrow: 1, gap: 2, minWidth: 0 }}>
      <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400" numberOfLines={1}>
        {label}
      </Text>
      <Text
        adjustsFontSizeToFit
        className="font-sans text-lg font-semibold text-neutral-900 dark:text-white"
        numberOfLines={1}
      >
        {value}
      </Text>
      {sub}
    </View>
  )
}

/**
 * OpenSea-style stats (dentro-seeker#34): volume, sales, floor, average. Feedback (Papito, 14-Dec): no green/red change lines.
 * `full` adds the top sellers. Shown per event only (Papito, 15-Dec: not on the events list). Feedback 41c40de9: no per-day bars on the event,
 * only the totals.
 */
export function MarketUiStats({
  stats,
  cur,
  rates,
  full,
}: {
  stats: MarketStatsBlock
  cur: Currency
  rates?: UsdcRates
  full?: boolean
}) {
  const t = useT()

  return (
    <DentroUiCard style={{ gap: 14, padding: 16 }}>
      <View className="flex-row flex-wrap" style={{ columnGap: 12, rowGap: 12 }}>
        <Tile label={t('Total volume')} value={money(stats.volume_usdc, cur, rates)} />
        <Tile label={t('Last 24 h')} value={money(stats.volume_24h, cur, rates)} />
        <Tile
          label={t('Floor price')}
          value={stats.floor_usdc === null ? t('Nothing on sale') : money(stats.floor_usdc, cur, rates)}
        />
        <Tile
          label={t('Sales')}
          sub={
            stats.sales ? (
              <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400" numberOfLines={1}>
                {t('avg {price}', { price: money(stats.avg_usdc, cur, rates) })}
              </Text>
            ) : null
          }
          value={String(stats.sales)}
        />
      </View>
      {full && stats.top_sellers.length ? (
        <View className="gap-2">
          <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">{t('Top sellers')}</Text>
          {stats.top_sellers.map((s, i) => (
            <View key={s.seller_id} className="flex-row items-center gap-2">
              <Text className="font-sans text-sm text-neutral-500" style={{ width: 16 }}>
                {String(i + 1)}
              </Text>
              <DentroUiAvatar seller={{ id: s.seller_id, name: s.name || '' }} size={22} />
              <Text
                className="font-sans text-sm text-neutral-900 dark:text-white"
                numberOfLines={1}
                style={{ flex: 1 }}
              >
                {s.name || t('Seller')}
              </Text>
              <Text className="font-sans text-sm text-neutral-600 dark:text-neutral-300">
                {`${money(s.volume_usdc, cur, rates)} · ${s.sales === 1 ? t('1 sale') : t('{n} sales', { n: s.sales })}`}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </DentroUiCard>
  )
}
