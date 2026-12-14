import { useQuery } from '@tanstack/react-query'

import { api } from '@/api/client'
import { loadOrders, loadQr, saveOrders, saveQr } from '@/features/tickets/tickets-store'

export const ACTIVE = new Set(['paid', 'issue', 'dispute'])

/** My orders; falls back to the copy saved on the phone when offline. Prefetches the QR of active tickets. */
export function useMyOrders(address: string | undefined, enabled: boolean) {
  return useQuery({
    enabled: !!address && enabled,
    queryKey: ['dentro', 'orders', address],
    queryFn: async () => {
      const a = address as string
      try {
        const { orders } = await api.orders()
        saveOrders(a, orders)
        for (const o of orders) {
          if (o.role === 'buyer' && ACTIVE.has(o.state) && !loadQr(a, o.id)) {
            api
              .order(o.id, true)
              .then((r) => r.order.qr && saveQr(a, o.id, r.order.qr))
              .catch(() => undefined)
          }
        }
        return { orders, offline: false }
      } catch (e) {
        const cached = loadOrders(a)
        if (cached) return { orders: cached, offline: true }
        throw e
      }
    },
    staleTime: 15_000,
  })
}

/** One order with its QR (saved on the phone; the saved copy is used when offline). */
export function useTicket(address: string | undefined, id: string, enabled: boolean) {
  return useQuery({
    enabled: !!address && enabled,
    queryKey: ['dentro', 'ticket', address, id],
    queryFn: async () => {
      const a = address as string
      try {
        const { order } = await api.order(id, true)
        if (order.qr) saveQr(a, id, order.qr)
        return { order, qr: order.qr ?? loadQr(a, id), offline: false }
      } catch (e) {
        const order = loadOrders(a)?.find((o) => o.id === id)
        if (order) return { order, qr: loadQr(a, id), offline: true }
        throw e
      }
    },
  })
}

/** Listings you put up for sale (GET /listings?mine=1, server-filtered to the signed-in seller). */
export function useMyListings(address: string | undefined, enabled: boolean) {
  return useQuery({
    enabled: !!address && enabled,
    queryKey: ['dentro', 'my-listings', address],
    queryFn: async () => (await api.myListings()).listings,
    staleTime: 15_000,
  })
}
