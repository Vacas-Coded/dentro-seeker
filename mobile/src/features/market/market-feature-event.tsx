import { Link } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Text, View } from 'react-native'

import { AlertsFeatureCard } from '@/features/alerts/alerts-feature-card'
import { eventDates, eventOf } from '@/features/catalog/catalog'
import { useCurrency, useRates } from '@/features/catalog/money'
import { DentroUiAttribution } from '@/features/dentro/dentro-ui-attribution'
import { DentroUiEmptyState, DentroUiErrorState } from '@/features/dentro/dentro-ui-error-state'
import { useListings } from '@/features/market/market-data-access'
import { MarketUiCurrencyPicker } from '@/features/market/market-ui-currency-picker'
import { MarketUiListingRow } from '@/features/market/market-ui-listing-row'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

export function MarketFeatureEvent({ eventId }: { eventId: string }) {
  const e = eventOf(eventId)
  const listings = useListings()
  const rates = useRates()
  const cur = useCurrency()
  const list = (listings.data?.listings ?? []).filter((l) => l.event_id === eventId)

  if (!e) {
    return (
      <ShellUiPage>
        <Text className="text-base text-neutral-700 dark:text-neutral-300">This event is not on Dentro.</Text>
      </ShellUiPage>
    )
  }

  return (
    <ShellUiPage onRefresh={() => void listings.refetch()} refreshing={listings.isRefetching}>
      <View className="gap-1 pt-2">
        <Text className="text-2xl font-bold text-neutral-900 dark:text-white">{e.name}</Text>
        <Text className="text-sm text-neutral-500 dark:text-neutral-400">
          {e.city} · {eventDates(e)}
        </Text>
      </View>
      <MarketUiCurrencyPicker />
      {listings.isLoading ? <Text className="text-sm text-neutral-500">Loading listings...</Text> : null}
      {listings.isError ? (
        <DentroUiErrorState
          error={listings.error}
          onRetry={() => void listings.refetch()}
          retrying={listings.isFetching}
          title="Couldn't load the listings"
        />
      ) : null}
      {!listings.isLoading && !listings.isError && !list.length ? (
        <DentroUiEmptyState
          icon="pricetags-outline"
          text="Nobody is selling for this event right now. Set a price alert below and we'll tell you when one shows up, or sell yours."
          title="Nothing on sale yet"
        >
          <Link asChild href="/market/sell">
            <Button size="sm" variant="outline">
              Sell a side-event ticket
            </Button>
          </Link>
        </DentroUiEmptyState>
      ) : null}
      {list.map((l) => (
        <MarketUiListingRow key={l.id} cur={cur} listing={l} rates={rates.data} />
      ))}
      <AlertsFeatureCard eventId={eventId} listings={listings.data?.listings ?? []} />
      <DentroUiAttribution extra="local-currency prices converted with live rates" />
    </ShellUiPage>
  )
}
