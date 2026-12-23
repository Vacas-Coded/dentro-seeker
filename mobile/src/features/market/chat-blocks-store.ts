import { useStore } from '@nanostores/react'
import { atom } from 'nanostores'
import { createMMKV } from 'react-native-mmkv'

import { type BlockedPerson, parseBlocked, withBlocked, withoutBlocked } from '@/features/market/chat-blocks'

const KEY = 'chat-blocked'
const prefs = createMMKV({ id: 'dentro-prefs' })
const $blocked = atom<BlockedPerson[]>(parseBlocked(prefs.getString(KEY)))

function save(list: BlockedPerson[]) {
  prefs.set(KEY, JSON.stringify(list))
  $blocked.set(list)
}

export const blockPerson = (person: BlockedPerson) => save(withBlocked($blocked.get(), person))
export const unblockPerson = (id: string) => save(withoutBlocked($blocked.get(), id))
export const useBlocked = () => useStore($blocked)
