import { Link } from 'expo-router'
import { Card } from 'heroui-native/card'
import { Pressable, Text, View } from 'react-native'

import type { Order } from '@/api/types'
import { itemName, eventOf } from '@/features/catalog/catalog'
import { usdc } from '@/features/catalog/money'
import { errorText } from '@/features/dentro/dentro-errors'
import { SessionUiGate } from '@/features/session/session-ui-gate'
import { useSession } from '@/features/session/use-session'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { useMyOrders } from '@/features/tickets/tickets-data-access'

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
      {q.isError ? <Text className="text-sm text-red-600">{errorText(q.error)}</Text> : null}
      {!q.isLoading && !mine.length ? (
        <Text className="text-base text-neutral-600 dark:text-neutral-300">
          No tickets yet. Buy one in Market and its QR shows up here, saved on your phone.
        </Text>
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

export function TicketsFeatureList() {
  return (
    <ShellUiPage>
      <SessionUiGate why="Sign in with your wallet to see the tickets you bought. Their QR stays on this phone for offline use.">
        <TicketsList />
      </SessionUiGate>
    </ShellUiPage>
  )
}
