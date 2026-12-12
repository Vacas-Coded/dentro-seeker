import Ionicons from '@expo/vector-icons/Ionicons'
import { Link } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Pressable, Text, View } from 'react-native'

import { EVENT_IDS, EVENTS, eventDates } from '@/features/catalog/catalog'
import { DentroUiAttribution } from '@/features/dentro/dentro-ui-attribution'
import { DentroUiErrorState } from '@/features/dentro/dentro-ui-error-state'
import {
  DentroUiChip,
  DentroUiEventBanner,
  DentroUiKicker,
  DentroUiSectionTitle,
  DentroUiTitle,
} from '@/features/dentro/dentro-ui-kit'
import { useT } from '@/i18n/i18n'
import { useListings } from '@/features/market/market-data-access'
import { MarketUiCurrencyPicker } from '@/features/market/market-ui-currency-picker'
import { colors } from '@/features/shell/theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

export function MarketFeatureEvents() {
  const t = useT()
  const listings = useListings()
  const count = (id: string) => listings.data?.listings.filter((l) => l.event_id === id).length ?? 0

  return (
    <ShellUiPage onRefresh={() => void listings.refetch()} refreshing={listings.isRefetching}>
      <View className="gap-3 pt-2">
        <DentroUiTitle>{t('Tickets for crypto weeks, from real people')}</DentroUiTitle>
        <Text className="font-sans text-base leading-6 text-neutral-600 dark:text-neutral-300">
          {t(
            "Tickets and side-event QRs from people who can't go. You pay into an escrow and the seller is paid after the event.",
          )}
        </Text>
        <MarketUiCurrencyPicker />
        <Link asChild href="/market/sell">
          <Button>{t('Sell a side-event ticket')}</Button>
        </Link>
        <Link asChild href="/market/scan">
          <Button variant="outline">
            <View className="flex-row items-center justify-center gap-2">
              <Ionicons color={colors.accSoft} name="scan-outline" size={18} />
              <Button.Label>{t('Check a ticket QR with the camera')}</Button.Label>
            </View>
          </Button>
        </Link>
      </View>
      {listings.isError ? (
        <DentroUiErrorState
          error={listings.error}
          onRetry={() => void listings.refetch()}
          retrying={listings.isFetching}
          title={t("Couldn't load the market")}
        />
      ) : null}
      <DentroUiSectionTitle>{t('Events')}</DentroUiSectionTitle>
      {EVENT_IDS.map((id) => {
        const e = EVENTS[id]
        const n = count(id)
        return (
          <Link key={id} asChild href={{ pathname: '/market/[event]', params: { event: id } }}>
            <Pressable accessibilityLabel={`${e.name}, ${e.city}`} accessibilityRole="button">
              <DentroUiEventBanner eventId={id} height={172}>
                <DentroUiKicker color="rgba(255,255,255,0.75)">
                  {`${e.sideOnly ? t('Side events') : t('Tickets & side events')} · ${e.city}`}
                </DentroUiKicker>
                <DentroUiTitle color="#ffffff" size={26}>
                  {e.name}
                </DentroUiTitle>
                <View className="flex-row flex-wrap items-center gap-2">
                  <View className="flex-row items-center gap-1.5">
                    <Ionicons color="rgba(255,255,255,0.86)" name="calendar-outline" size={14} />
                    <Text className="font-sans text-sm" style={{ color: 'rgba(255,255,255,0.86)' }}>
                      {eventDates(e)}
                    </Text>
                  </View>
                  <DentroUiChip
                    icon="ticket-outline"
                    label={
                      listings.isLoading
                        ? t('Loading...')
                        : listings.isError
                          ? t('Listings unavailable')
                          : n === 1
                            ? t('1 on sale')
                            : n
                              ? t('{n} on sale', { n })
                              : t('Nothing on sale yet')
                    }
                    tone={n ? 'brand' : 'neutral'}
                  />
                </View>
              </DentroUiEventBanner>
            </Pressable>
          </Link>
        )
      })}
      <DentroUiAttribution extra={t('local-currency prices converted with live rates')} />
    </ShellUiPage>
  )
}
