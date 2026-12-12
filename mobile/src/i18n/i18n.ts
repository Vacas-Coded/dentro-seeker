import { useStore } from '@nanostores/react'
import { atom } from 'nanostores'
import { createMMKV } from 'react-native-mmkv'

import { ES } from '@/i18n/es'

// UI language (issue #16). English strings are the keys: `t('Buy')` shows "Buy" in English and ES['Buy'] in Spanish.
// Placeholders: `t('Step {n} of {total}', { n: 1, total: 3 })`. Every literal passed to t() must have a Spanish entry in
// src/i18n/es/*.ts (checked by `npm test`, scripts/test-i18n.mjs).
export type Lang = 'en' | 'es'
export const LANGS: { id: Lang; label: string }[] = [
  { id: 'en', label: 'English' },
  { id: 'es', label: 'Español' },
]

const prefs = createMMKV({ id: 'dentro-prefs' })
const saved = prefs.getString('lang') as Lang | undefined
export const $lang = atom<Lang>(saved === 'es' || saved === 'en' ? saved : 'en')

export function setLang(l: Lang) {
  prefs.set('lang', l)
  $lang.set(l)
}

export type Vars = Record<string, string | number>

function fill(s: string, vars?: Vars) {
  if (!vars) return s
  return s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m))
}

/** Translate an English UI string to the current language. Reads the language at call time. */
export function t(s: string, vars?: Vars): string {
  return fill($lang.get() === 'es' ? (ES[s] ?? s) : s, vars)
}

/**
 * Marks a module-level English string for translation without translating it yet (the language can change later):
 * `const ERR = { x: tk('Not found') }` then `t(ERR.x)` when rendering. The i18n test checks tk() literals too.
 */
export const tk = (s: string) => s

/** Locale for numbers and dates. */
export function locale() {
  return $lang.get() === 'es' ? 'es-ES' : 'en-US'
}

/** Re-renders the component when the language changes; returns `t`. */
export function useT() {
  useStore($lang)
  return t
}

export function useLang() {
  return useStore($lang)
}
