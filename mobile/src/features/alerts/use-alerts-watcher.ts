import { useStore } from '@nanostores/react'
import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'

import { api } from '@/api/client'
import { $alerts, checkAlerts } from '@/features/alerts/alerts-store'

/** While the app is open, re-reads listings every minute when there are price alerts and notifies matches. */
export function useAlertsWatcher() {
  const alerts = useStore($alerts)
  const q = useQuery({
    queryKey: ['dentro', 'listings'],
    queryFn: () => api.listings(),
    enabled: alerts.length > 0,
    refetchInterval: alerts.length > 0 ? 60_000 : false,
    staleTime: 10_000,
  })
  useEffect(() => {
    if (q.data) void checkAlerts(q.data.listings).catch(() => undefined)
  }, [q.data])
}
