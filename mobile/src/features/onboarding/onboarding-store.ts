import { atom } from 'nanostores'
import { createMMKV } from 'react-native-mmkv'

// First-run intro: shown once, can be reopened from Settings.
const prefs = createMMKV({ id: 'dentro-prefs' })
const KEY = 'onboarded.v1'

export const $showIntro = atom<boolean>(!prefs.getBoolean(KEY))

export function finishIntro() {
  prefs.set(KEY, true)
  $showIntro.set(false)
}

export function reopenIntro() {
  $showIntro.set(true)
}
