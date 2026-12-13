import Ionicons from '@expo/vector-icons/Ionicons'
import { Text, View } from 'react-native'

import type { MarketStatsBlock } from '@/api/client'
import type { Currency, UsdcRates } from '@/api/types'
import { localPrice, num, usdc } from '@/features/catalog/money'
import { DentroUiAvatar, DentroUiCard } from '@/features/dentro/dentro-ui-kit'
import { colors } from '@/features/shell/theme'
import { useT } from '@/i18n/i18n'

const DAYS = 14

/** USDC amount in the viewer's currency (CoinGecko rates), USDC when there is no rate yet. */
function money(amount: number, cur: Currency, rates?: UsdcRates) {
  return localPrice({ price_usdc: amount, price_fiat: null, currency: cur }, cur, rates) ?? usdc(amount)
}

/** Last 14 UTC days, zero where nothing sold (the server only sends days with sales). */
export function lastDays(byDay: MarketStatsBlock['by_day'], now = Date.now()) {
  const m = new Map(byDay.map((d) => [d.day, d.volume_usdc]))
  return Array.from({ length: DAYS }, (_, i) => {
    const day = new Date(now - (DAYS - 1 - i) * 86_400_000).toISOString().slice(0, 10)
    return { day, volume_usdc: m.get(day) ?? 0 }
  })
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

function Change({ pct, label }: { pct: number | null; label: string }) {
  if (pct === null) return <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">{label} · —</Text>
  const up = pct > 0
  const flat = pct === 0
  const color = flat ? colors.mut : up ? colors.ok : colors.neg
  return (
    <View className="flex-row items-center gap-1">
      {flat ? null : <Ionicons color={color} name={up ? 'arrow-up' : 'arrow-down'} size={11} />}
      <Text style={{ color, fontSize: 12 }}>{`${label} ${up ? '+' : ''}${num(pct, 1)}%`}</Text>
    </View>
  )
}

/**
 * OpenSea-style stats (dentro-seeker#34): volume, sales, floor, average and 24 h / 7 d change.
 * `full` adds the volume-per-day chart (last 14 days) and the top sellers; the Market header uses the short one.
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
  const days = full ? lastDays(stats.by_day) : []
  const max = Math.max(1, ...days.map((d) => d.volume_usdc))

  return (
    <DentroUiCard style={{ gap: 14, padding: 16 }}>
      <View className="flex-row flex-wrap" style={{ columnGap: 12, rowGap: 12 }}>
        <Tile
          label={t('Total volume')}
          sub={<Change label={t('7 d')} pct={stats.change_7d_pct} />}
          value={money(stats.volume_usdc, cur, rates)}
        />
        <Tile
          label={t('Last 24 h')}
          sub={<Change label={t('vs day before')} pct={stats.change_24h_pct} />}
          value={money(stats.volume_24h, cur, rates)}
        />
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
      {full ? (
        <View className="gap-2">
          <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">
            {t('Volume per day · last 14 days')}
          </Text>
          <View
            accessibilityLabel={t('Volume per day · last 14 days')}
            className="flex-row items-end"
            style={{ gap: 3, height: 64 }}
          >
            {days.map((d) => (
              <View
                key={d.day}
                style={{
                  backgroundColor: d.volume_usdc ? colors.acc : colors.bd2,
                  borderRadius: 3,
                  flex: 1,
                  height: d.volume_usdc ? Math.max(4, (d.volume_usdc / max) * 64) : 2,
                }}
              />
            ))}
          </View>
          <View className="flex-row justify-between">
            <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">{days[0]?.day.slice(5)}</Text>
            <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">{t('today')}</Text>
          </View>
        </View>
      ) : null}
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
