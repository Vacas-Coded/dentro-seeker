import { createMMKV } from 'react-native-mmkv'

import type { Order } from '@/api/types'

// Tickets saved on the phone so they open without internet (same idea as the web's IndexedDB "sides-tickets").
// Keys are scoped by wallet address; wiped on sign-out.
const store = createMMKV({ id: 'dentro-tickets' })
const IMGRE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/

export function saveQr(address: string, orderId: string, dataUrl: string) {
  if (IMGRE.test(dataUrl)) store.set(`qr:${address}:${orderId}`, dataUrl)
}

export function loadQr(address: string, orderId: string): string | null {
  const v = store.getString(`qr:${address}:${orderId}`)
  return v && IMGRE.test(v) ? v : null
}

export function saveOrders(address: string, orders: Order[]) {
  store.set(`orders:${address}`, JSON.stringify(orders))
}

export function loadOrders(address: string): Order[] | null {
  try {
    const v = store.getString(`orders:${address}`)
    return v ? (JSON.parse(v) as Order[]) : null
  } catch {
    return null
  }
}

export function wipeTickets() {
  store.clearAll()
}
