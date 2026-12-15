import { useStore } from '@nanostores/react'
import * as Notifications from 'expo-notifications'
import { AndroidImportance, SchedulableTriggerInputTypes } from 'expo-notifications'
import { useRouter } from 'expo-router'
import { useEffect, useRef } from 'react'
import { createMMKV } from 'react-native-mmkv'

import type { Order } from '@/api/types'
import { eventOf } from '@/features/catalog/catalog'
import { $expired } from '@/features/session/session-store'
import { useSession } from '@/features/session/use-session'
import { useMyOrders } from '@/features/tickets/tickets-data-access'
import { needsPermission, planReminders, REMINDER_PREFIX } from '@/features/tickets/tickets-reminders-plan'
import { t } from '@/i18n/i18n'

// Local reminders for the tickets you bought (24 h / 2 h before, "All good?" after). Synced whenever My tickets loads
// (same query, so also at start-up with a session); tapping one opens that ticket.
const CHANNEL = 'ticket-reminders'
const store = createMMKV({ id: 'dentro-reminders' })

async function allowed(plan: ReturnType<typeof planReminders>) {
  const perm = await Notifications.getPermissionsAsync()
  if (perm.granted) return true
  // Asked once, the first time a ticket has something to remind; a "no" is respected and nothing else is blocked.
  if (!needsPermission(plan) || !perm.canAskAgain || store.getBoolean('asked')) return false
  store.set('asked', true)
  return (await Notifications.requestPermissionsAsync()).granted
}

/** Schedules what is planned and cancels reminders of tickets that are gone (sold, refunded, signed out). Idempotent. */
export async function syncTicketReminders(orders: Order[], now = Date.now()) {
  const plan = planReminders(orders, eventOf, now)
  const scheduled = (await Notifications.getAllScheduledNotificationsAsync()).filter((n) =>
    n.identifier.startsWith(REMINDER_PREFIX),
  )
  const wanted = new Set(plan.map((r) => r.id))
  for (const n of scheduled) {
    if (!wanted.has(n.identifier)) await Notifications.cancelScheduledNotificationAsync(n.identifier)
  }
  if (!plan.length || !(await allowed(plan))) return
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: t('Ticket reminders'),
    importance: AndroidImportance.DEFAULT,
  })
  for (const r of plan) {
    const body = t(r.body)
    const same = scheduled.find((n) => n.identifier === r.id)
    if (same && same.content.data?.at === r.at && same.content.body === body) continue
    await Notifications.scheduleNotificationAsync({
      identifier: r.id,
      content: { title: r.title, body, data: { orderId: r.orderId, at: r.at } },
      trigger: { type: SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL },
    })
  }
}

/** Mounted once in the tab layout: keeps the reminders in sync and opens /tickets/[id] when one is tapped. */
export function useTicketReminders() {
  const router = useRouter()
  const { address, loaded, session } = useSession()
  const expired = useStore($expired)
  const q = useMyOrders(address, !!session)
  const orders = q.data?.orders

  useEffect(() => {
    if (orders) void syncTicketReminders(orders).catch(() => undefined)
  }, [orders])

  // Signed out on purpose (not an expired session, whose saved tickets still open offline): drop every reminder.
  useEffect(() => {
    if (loaded && !session && !expired) void syncTicketReminders([]).catch(() => undefined)
  }, [loaded, session, expired])

  const last = Notifications.useLastNotificationResponse()
  const opened = useRef<string | null>(null)
  useEffect(() => {
    if (!last || last.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return
    const req = last.notification.request
    const id = req.content.data?.orderId
    if (!req.identifier.startsWith(REMINDER_PREFIX) || typeof id !== 'string' || opened.current === req.identifier)
      return
    opened.current = req.identifier
    router.push({ pathname: '/tickets/[id]', params: { id } })
    void Notifications.clearLastNotificationResponseAsync().catch(() => undefined)
  }, [last, router])
}
