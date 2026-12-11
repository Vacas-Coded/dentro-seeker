import { useLocalSearchParams } from 'expo-router'

import { TicketsFeatureDetail } from '@/features/tickets/tickets-feature-detail'

export default function Ticket() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <TicketsFeatureDetail id={String(id)} />
}
