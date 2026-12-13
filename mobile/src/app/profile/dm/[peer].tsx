import { useLocalSearchParams } from 'expo-router'

import { ProfileDmFeature } from '@/features/profile/profile-messages'

export default function Dm() {
  const { peer, name } = useLocalSearchParams<{ peer: string; name?: string }>()
  return <ProfileDmFeature name={name ? String(name) : undefined} peer={String(peer)} />
}
