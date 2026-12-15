import Ionicons from '@expo/vector-icons/Ionicons'
import { Link, router } from 'expo-router'
import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'

import { EVENT_IDS, EVENTS, eventDates } from '@/features/catalog/catalog'
import { DentroUiErrorState } from '@/features/dentro/dentro-ui-error-state'
import {
  DentroUiChip,
  DentroUiEventBanner,
  DentroUiKicker,
  DentroUiSectionTitle,
  DentroUiTitle,
} from '@/features/dentro/dentro-ui-kit'
import { useT } from '@/i18n/i18n'
import { useEventVotes, useListings, voteScore } from '@/features/market/market-data-access'
import { MarketUiEventSearch } from '@/features/market/market-ui-event-search'
import { MarketUiEventVotes } from '@/features/market/market-ui-event-votes'
import { useSession } from '@/features/session/use-session'
import { colors, radii } from '@/features/shell/theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

export function MarketFeatureEvents() {
  const t = useT()
  const listings = useListings()
  const count = (id: string) => listings.data?.listings.filter((l) => l.event_id === id).length ?? 0
  const signedIn = !!useSession().session
  const votes = useEventVotes(signedIn)
  // Likes / dislikes (#35): hidden until the server has them (older API or table not created yet).
  const v = votes.data?.available ? votes.data : undefined
  const [sort, setSort] = useState<'date' | 'wanted'>('date')
  const ids = sort === 'wanted' && v ? [...EVENT_IDS].sort((a, b) => voteScore(v, b) - voteScore(v, a)) : EVENT_IDS
  const searchable = EVENT_IDS.map((id) => {
    const e = EVENTS[id]
    return { id, title: e.name, city: e.city, sub: `${e.city} · ${eventDates(e)}` }
  })

  return (
    <ShellUiPage
      onRefresh={() => {
        void listings.refetch()
        void votes.refetch()
      }}
      refreshing={listings.isRefetching}
    >
      {/* Currency: chosen in the onboarding, changed in Profile › Settings (feedback 7df3d396). Selling lives in the
            tab bar (feedback e1c332b5) and the QR check runs when you publish (feedback d9272418: no Scan screen). */}
      {listings.isError ? (
        <DentroUiErrorState
          error={listings.error}
          onRetry={() => void listings.refetch()}
          retrying={listings.isFetching}
          title={t('Market unavailable')}
        />
      ) : null}
      {/* Market stats (#34) live inside each event, scoped to it (feedback Papito 15-Dec), not on this list. */}
      <DentroUiSectionTitle>{t('Events')}</DentroUiSectionTitle>
      <MarketUiEventSearch
        items={searchable}
        onSelect={(id) => router.push({ pathname: '/market/[event]', params: { event: id } })}
      />
      {v ? (
        <View accessibilityRole="tablist" className="flex-row gap-2">
          {(
            [
              ['date', t('By date')],
              ['wanted', t('Most wanted')],
            ] as const
          ).map(([k, label]) => (
            <Pressable
              key={k}
              accessibilityRole="tab"
              accessibilityState={{ selected: sort === k }}
              className={sort === k ? undefined : 'border-neutral-300 dark:border-neutral-700'}
              onPress={() => setSort(k)}
              style={{
                backgroundColor: sort === k ? colors.acc : 'transparent',
                ...(sort === k ? { borderColor: colors.acc } : null),
                borderRadius: radii.pill,
                borderWidth: 1,
                justifyContent: 'center',
                minHeight: 36,
                paddingHorizontal: 14,
              }}
            >
              <Text
                className={sort === k ? undefined : 'text-neutral-900 dark:text-white'}
                style={{ ...(sort === k ? { color: colors.accInk } : null), fontSize: 14, fontWeight: '600' }}
              >
                {label}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {ids.map((id) => {
        const e = EVENTS[id]
        const n = count(id)
        return (
          <View key={id} className="gap-2">
            <Link asChild href={{ pathname: '/market/[event]', params: { event: id } }}>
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
                                : t('Nothing on sale')
                      }
                      tone={n ? 'brand' : 'neutral'}
                    />
                  </View>
                </DentroUiEventBanner>
              </Pressable>
            </Link>
            {v ? <MarketUiEventVotes eventId={id} name={e.name} signedIn={signedIn} votes={v} /> : null}
          </View>
        )
      })}
    </ShellUiPage>
  )
}
