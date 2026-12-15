import { Link } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Pressable, Text, View } from 'react-native'

import type { Listing } from '@/api/types'
import { eventOf, itemName } from '@/features/catalog/catalog'
import { usdc } from '@/features/catalog/money'
import { DentroUiEmptyState, DentroUiErrorState } from '@/features/dentro/dentro-ui-error-state'
import {
  type ChipTone,
  DentroUiCard,
  DentroUiChip,
  DentroUiDateStub,
  DentroUiSectionTitle,
} from '@/features/dentro/dentro-ui-kit'
import { listingDay } from '@/features/market/market-ui-listing-row'
import { useSession } from '@/features/session/use-session'
import { fonts, radii } from '@/features/shell/theme'
import { useMyListings } from '@/features/tickets/tickets-data-access'
import { tk, useT } from '@/i18n/i18n'

const LISTING_LABEL: Record<string, string> = {
  active: tk('On sale'),
  review: tk('In review'),
  draft: tk('Draft'),
  sold: tk('Sold'),
  removed: tk('Returned'),
}

const LISTING_TONE: Record<string, ChipTone> = { active: 'ok', review: 'warn', draft: 'neutral' }

// sides-app#665 «no custody, no listing»: the API says where each listing is; not public until Dentro holds the ticket.
const CUSTODY_LABEL: Record<string, string> = {
  pending_custody: tk('Pending custody'),
  review: tk('In review'),
  ready: tk('Ready · set price'),
  live: tk('On sale'),
  sold: tk('Sold'),
  removed: tk('Returned'),
}
const CUSTODY_TONE: Record<string, ChipTone> = { pending_custody: 'warn', review: 'warn', ready: 'ok', live: 'ok' }
const DONE = new Set(['sold', 'removed'])
const WAITING = tk('Waiting for ticket')

export type TicketsTab = 'tickets' | 'listings'

/** Tickets | My listings switch at the top of My tickets (feedback f1344712), same pills as the currency picker. */
export function TicketsUiTabs({ tab, onChange }: { tab: TicketsTab; onChange: (t: TicketsTab) => void }) {
  const t = useT()
  const tabs: { id: TicketsTab; label: string }[] = [
    { id: 'tickets', label: t('Tickets') },
    { id: 'listings', label: t('My listings') },
  ]
  return (
    <View accessibilityRole="tablist" className="flex-row gap-2">
      {tabs.map((x) => {
        const on = x.id === tab
        return (
          <Pressable
            key={x.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            className={on ? undefined : 'border-neutral-300 dark:border-neutral-700'}
            onPress={() => onChange(x.id)}
            style={[
              {
                borderRadius: radii.pill,
                borderWidth: 1,
                justifyContent: 'center',
                minHeight: 34,
                paddingHorizontal: 16,
              },
              on ? { backgroundColor: 'rgba(167,139,250,0.14)', borderColor: '#5b4ca0' } : null,
            ]}
          >
            <Text
              className={on ? undefined : 'text-neutral-700 dark:text-neutral-300'}
              style={[
                { fontFamily: fonts.body, fontSize: 13, fontWeight: on ? '700' : '500' },
                on ? { color: '#ede9fe' } : null,
              ]}
            >
              {x.label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

/** One of your listings: date stub, title, event, state chip and price; opens the listing. */
function MyListingRow({ l }: { l: Listing }) {
  const t = useT()
  const e = eventOf(l.event_id)
  const done = DONE.has(l.status)
  const cs = l.custody_state
  const card = (
    <DentroUiCard style={{ flexDirection: 'row', gap: 12, opacity: done ? 0.82 : 1, padding: 12 }}>
      <DentroUiDateStub day={listingDay(l)} style={{ alignSelf: 'stretch' }} tone={l.kind === 'qr' ? 'brand' : 'ok'} />
      <View className="flex-1 gap-1.5">
        <Text className="font-sans text-base font-bold text-neutral-900 dark:text-white" numberOfLines={2}>
          {itemName(l)}
        </Text>
        <Text className="font-sans text-sm text-neutral-500 dark:text-neutral-400" numberOfLines={1}>
          {e ? `${e.name} · ${e.city}` : l.event_id}
        </Text>
        <View className="flex-row items-center justify-between gap-2">
          <DentroUiChip
            label={
              cs && CUSTODY_LABEL[cs]
                ? t(CUSTODY_LABEL[cs])
                : l.draft
                  ? t(WAITING)
                  : LISTING_LABEL[l.status]
                    ? t(LISTING_LABEL[l.status])
                    : l.status
            }
            tone={
              cs && CUSTODY_LABEL[cs]
                ? (CUSTODY_TONE[cs] ?? 'neutral')
                : l.draft
                  ? 'warn'
                  : (LISTING_TONE[l.status] ?? 'neutral')
            }
          />
          {l.draft ? null : (
            <Text className="font-mono text-sm text-neutral-600 dark:text-neutral-400">{usdc(l.price_usdc)}</Text>
          )}
        </View>
      </View>
    </DentroUiCard>
  )
  // A listing taken down is gone from the market: nothing to open. Same while Dentro waits for the ticket (not public).
  if (l.status === 'removed' || (cs === 'pending_custody' && !l.draft)) return card
  // A ticket-first draft (#66) is not public and its price is a placeholder: Sell resumes it.
  if (l.draft)
    return (
      <Link asChild href="/sell">
        <Pressable accessibilityRole="button">{card}</Pressable>
      </Link>
    )
  return (
    <Link asChild href={{ pathname: '/market/listing/[id]', params: { id: l.id } }}>
      <Pressable accessibilityRole="button">{card}</Pressable>
    </Link>
  )
}

/** My tickets › My listings (feedback f1344712): what you have on sale, then what is sold or returned. */
export function TicketsFeatureListings() {
  const t = useT()
  const { address, session } = useSession()
  const q = useMyListings(address, !!session)
  const all = q.data ?? []
  const live = all.filter((l) => !DONE.has(l.status))
  const past = all.filter((l) => DONE.has(l.status))

  return (
    <>
      {q.isLoading ? <Text className="font-sans text-sm text-neutral-500">{t('Loading...')}</Text> : null}
      {q.isError ? (
        <DentroUiErrorState
          error={q.error}
          onRetry={() => void q.refetch()}
          retrying={q.isFetching}
          title={t('Listings unavailable')}
        />
      ) : null}
      {!q.isLoading && !q.isError && !all.length ? (
        <DentroUiEmptyState icon="pricetag-outline" title={t('No listings yet')}>
          <Link asChild href="/sell">
            <Button size="sm" variant="outline">
              {t('Sell')}
            </Button>
          </Link>
        </DentroUiEmptyState>
      ) : null}
      {live.length ? <DentroUiSectionTitle>{t('Active')}</DentroUiSectionTitle> : null}
      {live.map((l) => (
        <MyListingRow key={l.id} l={l} />
      ))}
      {past.length ? <DentroUiSectionTitle>{t('Past')}</DentroUiSectionTitle> : null}
      {past.map((l) => (
        <MyListingRow key={l.id} l={l} />
      ))}
    </>
  )
}
