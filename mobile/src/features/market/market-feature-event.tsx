import Ionicons from '@expo/vector-icons/Ionicons'
import { Link } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Text, View } from 'react-native'

import { AlertsFeatureCard } from '@/features/alerts/alerts-feature-card'
import { eventDates, eventOf } from '@/features/catalog/catalog'
import { useCurrency, useRates } from '@/features/catalog/money'
import { DentroUiAttribution } from '@/features/dentro/dentro-ui-attribution'
import { DentroUiEmptyState, DentroUiErrorState } from '@/features/dentro/dentro-ui-error-state'
import {
  DentroUiChip,
  DentroUiEventBanner,
  DentroUiKicker,
  DentroUiSectionTitle,
  DentroUiTitle,
} from '@/features/dentro/dentro-ui-kit'
import { useT } from '@/i18n/i18n'
import { useListings, useMarketStats } from '@/features/market/market-data-access'
import { MarketFeatureEventChat } from '@/features/market/market-feature-event-chat'
import { MarketUiListingRow } from '@/features/market/market-ui-listing-row'
import { MarketUiStats } from '@/features/market/market-ui-stats'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

export function MarketFeatureEvent({ eventId }: { eventId: string }) {
  const t = useT()
  const e = eventOf(eventId)
  const listings = useListings()
  const rates = useRates()
  const cur = useCurrency()
  const list = (listings.data?.listings ?? []).filter((l) => l.event_id === eventId)
  // Event › Stats (#34): only once the event has a sale or a ticket on sale; hidden on servers without /api/stats.
  const marketStats = useMarketStats()
  const stats = marketStats.data?.events?.[eventId]

  if (!e) {
    return (
      <ShellUiPage>
        <Text className="font-sans text-base text-neutral-700 dark:text-neutral-300">
          {t('This event is not on Dentro.')}
        </Text>
      </ShellUiPage>
    )
  }

  return (
    <ShellUiPage
      onRefresh={() => {
        void listings.refetch()
        void marketStats.refetch()
      }}
      refreshing={listings.isRefetching}
    >
      <View className="pt-2">
        <DentroUiEventBanner eventId={eventId} height={214}>
          <DentroUiKicker color="rgba(255,255,255,0.75)">
            {`${e.sideOnly ? t('Side events') : t('Tickets & side events')} · ${e.city}`}
          </DentroUiKicker>
          <DentroUiTitle color="#ffffff" size={32}>
            {e.name}
          </DentroUiTitle>
          <View className="flex-row flex-wrap items-center gap-x-4 gap-y-1">
            <View className="flex-row items-center gap-1.5">
              <Ionicons color="rgba(255,255,255,0.86)" name="calendar-outline" size={15} />
              <Text className="font-sans text-sm" style={{ color: 'rgba(255,255,255,0.86)' }}>
                {eventDates(e)}
              </Text>
            </View>
            <View className="flex-row items-center gap-1.5">
              <Ionicons color="rgba(255,255,255,0.86)" name="location-outline" size={15} />
              <Text className="font-sans text-sm" style={{ color: 'rgba(255,255,255,0.86)' }}>
                {e.city}
              </Text>
            </View>
          </View>
        </DentroUiEventBanner>
      </View>
      {stats ? (
        <>
          <DentroUiSectionTitle>{t('Stats')}</DentroUiSectionTitle>
          <MarketUiStats cur={cur} full rates={rates.data} stats={stats} />
        </>
      ) : null}
      {list.length ? (
        <DentroUiSectionTitle right={<DentroUiChip label={String(list.length)} tone="brand" />}>
          {t('Listings')}
        </DentroUiSectionTitle>
      ) : null}
      {listings.isLoading ? (
        <Text className="font-sans text-sm text-neutral-500">{t('Loading listings...')}</Text>
      ) : null}
      {listings.isError ? (
        <DentroUiErrorState
          error={listings.error}
          onRetry={() => void listings.refetch()}
          retrying={listings.isFetching}
          title={t("Couldn't load the listings")}
        />
      ) : null}
      {!listings.isLoading && !listings.isError && !list.length ? (
        <DentroUiEmptyState
          icon="pricetags-outline"
          text={t(
            "Nobody is selling for this event right now. Set a price alert below and we'll tell you when one shows up, or sell yours.",
          )}
          title={t('Nothing on sale yet')}
        >
          <Link asChild href={{ pathname: '/market/sell', params: { event: eventId } }}>
            <Button size="sm" variant="outline">
              {t('Sell a side-event ticket')}
            </Button>
          </Link>
        </DentroUiEmptyState>
      ) : null}
      {list.map((l) => (
        <MarketUiListingRow key={l.id} cur={cur} listing={l} rates={rates.data} />
      ))}
      <MarketFeatureEventChat event={e} eventId={eventId} />
      <AlertsFeatureCard eventId={eventId} listings={listings.data?.listings ?? []} />
      <DentroUiAttribution extra={t('local-currency prices converted with live rates')} />
    </ShellUiPage>
  )
}
