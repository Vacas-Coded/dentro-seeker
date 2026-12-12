import { atom } from 'nanostores'
import { createMMKV } from 'react-native-mmkv'

// First-run intro: shown once, can be reopened from Settings.
// Before it, a required step: currency + language (issue #16). Users who already saw the intro (v0.4 and older) only
// get that step once.
const prefs = createMMKV({ id: 'dentro-prefs' })
const KEY = 'onboarded.v1'
const PREFS_KEY = 'prefs.v1'

export const $showIntro = atom<boolean>(!prefs.getBoolean(KEY))
export const $needPrefs = atom<boolean>(!prefs.getBoolean(PREFS_KEY))

export function finishPrefs() {
  prefs.set(PREFS_KEY, true)
  $needPrefs.set(false)
}

export function finishIntro() {
  prefs.set(KEY, true)
  $showIntro.set(false)
}

export function reopenIntro() {
  $showIntro.set(true)
}
