import { useStore } from '@nanostores/react'
import * as Notifications from 'expo-notifications'
import { AndroidImportance } from 'expo-notifications'
import { atom } from 'nanostores'
import { createMMKV } from 'react-native-mmkv'

import type { Listing } from '@/api/types'
import { eventOf, itemName } from '@/features/catalog/catalog'
import { t } from '@/i18n/i18n'

// Price alerts, kept on the phone: "tell me when something for <event> is on sale at or under <max> USDC".
// Checked while Dentro is open (every minute and whenever listings load); a local notification fires once per listing.
export type PriceAlert = { eventId: string; maxUsdc: number; seen: string[] }

const store = createMMKV({ id: 'dentro-alerts' })

function read(): PriceAlert[] {
  try {
    return JSON.parse(store.getString('alerts') ?? '[]') as PriceAlert[]
  } catch {
    return []
  }
}

export const $alerts = atom<PriceAlert[]>(read())

function write(alerts: PriceAlert[]) {
  store.set('alerts', JSON.stringify(alerts))
  $alerts.set(alerts)
}

export function useAlert(eventId: string) {
  return useStore($alerts).find((a) => a.eventId === eventId) ?? null
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
})

export async function setAlert(eventId: string, maxUsdc: number, current: Listing[]) {
  const perm = await Notifications.requestPermissionsAsync()
  if (!perm.granted) throw new Error(t('Allow notifications for Dentro to get price alerts.'))
  await Notifications.setNotificationChannelAsync('price-alerts', {
    name: t('Price alerts'),
    importance: AndroidImportance.DEFAULT,
  })
  // Listings already on sale at that price count as seen: only new matches notify.
  write([
    ...$alerts.get().filter((a) => a.eventId !== eventId),
    {
      eventId,
      maxUsdc,
      seen: current.filter((l) => l.event_id === eventId && l.price_usdc <= maxUsdc).map((l) => l.id),
    },
  ])
}

export function removeAlert(eventId: string) {
  write($alerts.get().filter((a) => a.eventId !== eventId))
}

/** Compares live listings with the alerts and notifies new matches. */
export async function checkAlerts(listings: Listing[]) {
  const alerts = $alerts.get()
  if (!alerts.length) return
  let changed = false
  const next: PriceAlert[] = []
  for (const a of alerts) {
    const hits = listings.filter((l) => l.event_id === a.eventId && l.price_usdc <= a.maxUsdc && !a.seen.includes(l.id))
    for (const l of hits.slice(0, 3)) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: `${eventOf(l.event_id)?.name ?? 'Dentro'}: ${l.price_usdc.toFixed(2)} USDC`,
          body: t('{item} is on sale under your {max} USDC alert.', { item: itemName(l), max: a.maxUsdc }),
          data: { listingId: l.id },
        },
        trigger: { channelId: 'price-alerts' },
      })
    }
    if (hits.length) changed = true
    next.push(hits.length ? { ...a, seen: [...a.seen, ...hits.map((l) => l.id)].slice(-200) } : a)
  }
  if (changed) write(next)
}
