import { useQuery } from '@tanstack/react-query'

import { api } from '@/api/client'

/** All live listings (≤300, newest first). Filtering per event happens on the device to save calls. */
export function useListings() {
  return useQuery({ queryKey: ['dentro', 'listings'], queryFn: () => api.listings(), staleTime: 10_000 })
}

export function useListing(id: string | undefined) {
  const q = useListings()
  return { ...q, listing: q.data?.listings.find((l) => l.id === id) ?? null }
}
