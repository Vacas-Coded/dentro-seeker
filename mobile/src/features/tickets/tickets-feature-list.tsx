import { useStore } from '@nanostores/react'
import { Link } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Pressable, Text, View } from 'react-native'

import type { Order } from '@/api/types'
import { itemName, eventOf } from '@/features/catalog/catalog'
import { usdc } from '@/features/catalog/money'
import { DentroUiEmptyState, DentroUiErrorState } from '@/features/dentro/dentro-ui-error-state'
import { SessionUiGate } from '@/features/session/session-ui-gate'
import { $expired } from '@/features/session/session-store'
import { useSession } from '@/features/session/use-session'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { ACTIVE, useMyOrders } from '@/features/tickets/tickets-data-access'
import { loadOrders } from '@/features/tickets/tickets-store'

// Same chips as web/tickets.js.
export const STATE_LABEL: Record<string, string> = {
  paid: 'Ready to use',
  issue: 'Problem reported',
  dispute: 'Problem reported',
  released: 'Completed',
  refunded: 'Refunded',
  pending: 'Payment not finished',
}

function TicketRow({ o }: { o: Order }) {
  const e = eventOf(o.listing.event_id)
  return (
    <Link asChild href={{ pathname: '/tickets/[id]', params: { id: o.id } }}>
      <Pressable accessibilityRole="button">
        <Card className="gap-1 p-4">
          <Card.Title className="text-base font-bold">{itemName(o.listing)}</Card.Title>
          <Card.Description>{e ? `${e.name} · ${e.city}` : o.listing.event_id}</Card.Description>
          <View className="flex-row justify-between">
            <Text className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">
              {STATE_LABEL[o.state] ?? o.state}
            </Text>
            <Text className="text-sm text-neutral-600 dark:text-neutral-400">{usdc(o.price)}</Text>
          </View>
        </Card>
      </Pressable>
    </Link>
  )
}

function TicketsList() {
  const { address, session } = useSession()
  const q = useMyOrders(address, !!session)
  const mine = (q.data?.orders ?? []).filter((o) => o.role === 'buyer')
  const active = mine.filter((o) => ['paid', 'issue', 'dispute'].includes(o.state))
  const past = mine.filter((o) => !active.includes(o))

  return (
    <>
      {q.data?.offline ? (
        <Text className="text-sm text-amber-700 dark:text-amber-400">
          Offline · showing the tickets saved on this phone
        </Text>
      ) : null}
      {q.isLoading ? <Text className="text-sm text-neutral-500">Loading your tickets...</Text> : null}
      {q.isError ? (
        <DentroUiErrorState
          error={q.error}
          onRetry={() => void q.refetch()}
          retrying={q.isFetching}
          title="Couldn't load your tickets"
        />
      ) : null}
      {!q.isLoading && !q.isError && !mine.length ? (
        <DentroUiEmptyState
          icon="ticket-outline"
          text="Buy one in Market: its QR shows up here and is saved on your phone, so it opens at the door without internet."
          title="No tickets yet"
        >
          <Link asChild href="/market">
            <Button size="sm" variant="outline">
              Browse the market
            </Button>
          </Link>
        </DentroUiEmptyState>
      ) : null}
      {active.length ? <Text className="text-lg font-bold text-neutral-900 dark:text-white">Active</Text> : null}
      {active.map((o) => (
        <TicketRow key={o.id} o={o} />
      ))}
      {past.length ? <Text className="text-lg font-bold text-neutral-900 dark:text-white">Past</Text> : null}
      {past.map((o) => (
        <TicketRow key={o.id} o={o} />
      ))}
    </>
  )
}

/** Tickets saved on the phone, listed while signed out after a session expired. */
function SavedTickets({ address }: { address: string }) {
  const saved = (loadOrders(address) ?? []).filter((o) => o.role === 'buyer' && ACTIVE.has(o.state))
  if (!saved.length) return null
  return (
    <>
      <Text className="text-lg font-bold text-neutral-900 dark:text-white">Saved on this phone</Text>
      {saved.map((o) => (
        <TicketRow key={o.id} o={o} />
      ))}
    </>
  )
}

export function TicketsFeatureList() {
  const { address } = useSession()
  const expired = useStore($expired)
  const savedFor = address ?? expired
  return (
    <ShellUiPage>
      <SessionUiGate
        fallback={savedFor ? <SavedTickets address={savedFor} /> : null}
        why="Sign in with your wallet to see the tickets you bought. Their QR stays on this phone for offline use."
      >
        <TicketsList />
      </SessionUiGate>
    </ShellUiPage>
  )
}
