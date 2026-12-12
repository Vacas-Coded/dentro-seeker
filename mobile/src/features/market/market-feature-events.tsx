import { Link } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Pressable, Text, View } from 'react-native'

import { EVENT_IDS, EVENTS, eventDates } from '@/features/catalog/catalog'
import { DentroUiAttribution } from '@/features/dentro/dentro-ui-attribution'
import { useListings } from '@/features/market/market-data-access'
import { MarketUiCurrencyPicker } from '@/features/market/market-ui-currency-picker'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

export function MarketFeatureEvents() {
  const listings = useListings()
  const count = (id: string) => listings.data?.listings.filter((l) => l.event_id === id).length ?? 0

  return (
    <ShellUiPage>
      <View className="gap-2 pt-2">
        <Text className="text-base text-neutral-600 dark:text-neutral-300">
          Tickets and side-event QRs from people who can&apos;t go. You pay into an escrow and the seller is paid after
          the event.
        </Text>
        <MarketUiCurrencyPicker />
        <Link asChild href="/market/sell">
          <Button>Sell a side-event ticket</Button>
        </Link>
        <Link asChild href="/market/scan">
          <Button variant="outline">Check a ticket QR with the camera</Button>
        </Link>
      </View>
      {listings.isError ? (
        <Text className="text-sm text-red-600">Could not load listings. Pull to retry later.</Text>
      ) : null}
      {EVENT_IDS.map((id) => {
        const e = EVENTS[id]
        const n = count(id)
        return (
          <Link key={id} asChild href={{ pathname: '/market/[event]', params: { event: id } }}>
            <Pressable accessibilityRole="button">
              <Card className="gap-1 p-4">
                <Card.Title className="text-lg font-bold">{e.name}</Card.Title>
                <Card.Description>
                  {e.city} · {eventDates(e)}
                </Card.Description>
                <Text className="text-sm text-neutral-700 dark:text-neutral-300">
                  {listings.isLoading ? 'Loading...' : n === 1 ? '1 on sale' : `${n} on sale`}
                  {e.sideOnly ? ' · side events only' : ''}
                </Text>
              </Card>
            </Pressable>
          </Link>
        )
      })}
      <DentroUiAttribution extra="local-currency prices converted with live rates" />
    </ShellUiPage>
  )
}
