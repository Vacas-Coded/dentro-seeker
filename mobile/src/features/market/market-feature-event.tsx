import { Text, View } from 'react-native'

import { AlertsFeatureCard } from '@/features/alerts/alerts-feature-card'
import { eventDates, eventOf } from '@/features/catalog/catalog'
import { useCurrency, useRates } from '@/features/catalog/money'
import { DentroUiAttribution } from '@/features/dentro/dentro-ui-attribution'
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
    <ShellUiPage>
      <View className="gap-1 pt-2">
        <Text className="text-2xl font-bold text-neutral-900 dark:text-white">{e.name}</Text>
        <Text className="text-sm text-neutral-500 dark:text-neutral-400">
          {e.city} · {eventDates(e)}
        </Text>
      </View>
      <MarketUiCurrencyPicker />
      {listings.isLoading ? <Text className="text-sm text-neutral-500">Loading listings...</Text> : null}
      {listings.isError ? <Text className="text-sm text-red-600">Could not load listings.</Text> : null}
      {!listings.isLoading && !list.length ? (
        <Text className="text-base text-neutral-600 dark:text-neutral-300">Nothing on sale for this event yet.</Text>
      ) : null}
      {list.map((l) => (
        <MarketUiListingRow key={l.id} cur={cur} listing={l} rates={rates.data} />
      ))}
      <AlertsFeatureCard eventId={eventId} listings={listings.data?.listings ?? []} />
      <DentroUiAttribution extra="local-currency prices converted with live rates" />
    </ShellUiPage>
  )
}
