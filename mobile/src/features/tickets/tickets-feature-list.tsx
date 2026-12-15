import { useStore } from '@nanostores/react'
import { Link } from 'expo-router'
import { Button } from 'heroui-native/button'
import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'

import type { Order } from '@/api/types'
import { itemName, eventOf } from '@/features/catalog/catalog'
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
import { SessionUiGate } from '@/features/session/session-ui-gate'
import { $expired } from '@/features/session/session-store'
import { useSession } from '@/features/session/use-session'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { ACTIVE, useMyOrders } from '@/features/tickets/tickets-data-access'
import { type TicketsTab, TicketsFeatureListings, TicketsUiTabs } from '@/features/tickets/tickets-feature-listings'
import { loadOrders } from '@/features/tickets/tickets-store'
import { tk, useT } from '@/i18n/i18n'

// Same chips as web/tickets.js.
export const STATE_LABEL: Record<string, string> = {
  paid: tk('Ready to use'),
  issue: tk('Problem reported'),
  dispute: tk('Problem reported'),
  released: tk('Completed'),
  refunded: tk('Refunded'),
  pending: tk('Payment not finished'),
  refund_due: tk('Refund due'),
}

const STATE_TONE: Record<string, ChipTone> = {
  paid: 'ok',
  issue: 'warn',
  dispute: 'warn',
  released: 'neutral',
  refunded: 'neutral',
  pending: 'neg',
  refund_due: 'warn',
}

/** Ticket-like row (web My tickets .tkcard): date stub, title, event, state chip and price. */
function TicketRow({ o }: { o: Order }) {
  const t = useT()
  const e = eventOf(o.listing.event_id)
  const live = ['paid', 'issue', 'dispute'].includes(o.state)
  return (
    <Link asChild href={{ pathname: '/tickets/[id]', params: { id: o.id } }}>
      <Pressable accessibilityRole="button">
        <DentroUiCard style={{ flexDirection: 'row', gap: 12, opacity: live ? 1 : 0.82, padding: 12 }}>
          <DentroUiDateStub
            day={listingDay(o.listing)}
            style={{ alignSelf: 'stretch' }}
            tone={o.listing.kind === 'qr' ? 'brand' : 'ok'}
          />
          <View className="flex-1 gap-1.5">
            <Text className="font-sans text-base font-bold text-neutral-900 dark:text-white" numberOfLines={2}>
              {itemName(o.listing)}
            </Text>
            <Text className="font-sans text-sm text-neutral-500 dark:text-neutral-400" numberOfLines={1}>
              {e ? `${e.name} · ${e.city}` : o.listing.event_id}
            </Text>
            <View className="flex-row items-center justify-between gap-2">
              <DentroUiChip
                icon={o.state === 'paid' ? 'checkmark-circle-outline' : undefined}
                label={STATE_LABEL[o.state] ? t(STATE_LABEL[o.state]) : o.state}
                tone={STATE_TONE[o.state] ?? 'neutral'}
              />
              <Text className="font-mono text-sm text-neutral-600 dark:text-neutral-400">{usdc(o.price)}</Text>
            </View>
          </View>
        </DentroUiCard>
      </Pressable>
    </Link>
  )
}

function TicketsList() {
  const t = useT()
  const { address, session } = useSession()
  const q = useMyOrders(address, !!session)
  const mine = (q.data?.orders ?? []).filter((o) => o.role === 'buyer')
  const active = mine.filter((o) => ['paid', 'issue', 'dispute'].includes(o.state))
  const past = mine.filter((o) => !active.includes(o))

  return (
    <>
      {q.data?.offline ? (
        <DentroUiChip icon="cloud-offline-outline" label={t('Offline · saved tickets')} tone="warn" />
      ) : null}
      {q.isLoading ? <Text className="font-sans text-sm text-neutral-500">{t('Loading your tickets...')}</Text> : null}
      {q.isError ? (
        <DentroUiErrorState
          error={q.error}
          onRetry={() => void q.refetch()}
          retrying={q.isFetching}
          title={t('Tickets unavailable')}
        />
      ) : null}
      {!q.isLoading && !q.isError && !mine.length ? (
        <DentroUiEmptyState icon="ticket-outline" title={t('No tickets yet')}>
          <Link asChild href="/market">
            <Button size="sm" variant="outline">
              {t('Browse the market')}
            </Button>
          </Link>
        </DentroUiEmptyState>
      ) : null}
      {active.length ? <DentroUiSectionTitle>{t('Active')}</DentroUiSectionTitle> : null}
      {active.map((o) => (
        <TicketRow key={o.id} o={o} />
      ))}
      {past.length ? <DentroUiSectionTitle>{t('Past')}</DentroUiSectionTitle> : null}
      {past.map((o) => (
        <TicketRow key={o.id} o={o} />
      ))}
    </>
  )
}

/** Tickets saved on the phone, listed while signed out after a session expired. */
function SavedTickets({ address }: { address: string }) {
  const t = useT()
  const saved = (loadOrders(address) ?? []).filter((o) => o.role === 'buyer' && ACTIVE.has(o.state))
  if (!saved.length) return null
  return (
    <>
      <DentroUiSectionTitle>{t('Saved on this phone')}</DentroUiSectionTitle>
      {saved.map((o) => (
        <TicketRow key={o.id} o={o} />
      ))}
    </>
  )
}

/** Signed in: your tickets, or your own listings (feedback f1344712). */
function TicketsTabs() {
  const [tab, setTab] = useState<TicketsTab>('tickets')
  return (
    <>
      <TicketsUiTabs tab={tab} onChange={setTab} />
      {tab === 'tickets' ? <TicketsList /> : <TicketsFeatureListings />}
    </>
  )
}

export function TicketsFeatureList() {
  const t = useT()
  const { address } = useSession()
  const expired = useStore($expired)
  const savedFor = address ?? expired
  return (
    <ShellUiPage>
      <SessionUiGate fallback={savedFor ? <SavedTickets address={savedFor} /> : null} why={t('Sign in to see tickets')}>
        <TicketsTabs />
      </SessionUiGate>
    </ShellUiPage>
  )
}
