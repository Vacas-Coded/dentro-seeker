import * as SystemUI from 'expo-system-ui'
import { useEffect } from 'react'
import { createMMKV } from 'react-native-mmkv'
import { Uniwind, useUniwind } from 'uniwind'

import { colors, fonts } from '@/features/shell/theme'
import { tk } from '@/i18n/i18n'

export type Theme = 'dark' | 'light' | 'system'
export type ThemeOption = { label: string; name: Theme }

// Dentro palette (web app): violet accent on near-black. Light keeps the same brand on a pale violet-grey.
const ACTIVE_TINT = colors.acc
const ACTIVE_TINT_LIGHT = '#7c5cf0'
const BG_DARK = colors.bg
const BG_LIGHT = '#f6f5fb'
const FG_DARK = colors.tx
const FG_LIGHT = colors.bg2
const MUTED_DARK = colors.mut
const MUTED_LIGHT = '#5f5f6c'

// The web app is dark-only, so the phone app starts dark too; a choice made in Settings is kept across launches.
const prefs = createMMKV({ id: 'dentro-prefs' })
const THEME_KEY = 'theme.v1'

export function applySavedTheme() {
  const saved = prefs.getString(THEME_KEY) as Theme | undefined
  Uniwind.setTheme(saved === 'light' || saved === 'system' ? saved : 'dark')
}

const themes: ThemeOption[] = [
  { label: tk('Dark'), name: 'dark' },
  { label: tk('Light'), name: 'light' },
  { label: tk('System'), name: 'system' },
]

export interface UseThemeResult {
  activeTheme: Theme
  backgroundColor: string
  borderColor: string
  foregroundColor: string
  iconColor: { default: string; selected: string }
  indicatorColor: string
  isDark: boolean
  isLight: boolean
  mutedColor: string
  navigationHeaderOptions: {
    headerShadowVisible: false
    headerStyle: { backgroundColor: string }
    headerTitleAlign: 'left'
    headerTintColor: string
    headerTitleStyle: { color: string; fontFamily: string }
  }
  theme: 'dark' | 'light'
  themes: ThemeOption[]
  tintColor: string
}

export function setTheme(theme: Theme) {
  prefs.set(THEME_KEY, theme)
  Uniwind.setTheme(theme)
}

export function useTheme(): UseThemeResult {
  const { hasAdaptiveThemes, theme } = useUniwind()
  const isDark = theme === 'dark'
  const isLight = theme === 'light'
  const backgroundColor = isLight ? BG_LIGHT : BG_DARK
  const foregroundColor = isLight ? FG_LIGHT : FG_DARK
  const mutedColor = isLight ? MUTED_LIGHT : MUTED_DARK
  const tintColor = isLight ? ACTIVE_TINT_LIGHT : ACTIVE_TINT
  const borderColor = isLight ? '#e4e2ef' : colors.bd

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(backgroundColor).catch(() => undefined)
  }, [backgroundColor])

  return {
    activeTheme: hasAdaptiveThemes ? 'system' : theme,
    backgroundColor,
    borderColor,
    foregroundColor,
    iconColor: { default: mutedColor, selected: tintColor },
    indicatorColor: isLight ? '#ece8fd' : 'rgba(167,139,250,0.14)',
    isDark,
    isLight,
    mutedColor,
    navigationHeaderOptions: {
      headerShadowVisible: false,
      headerStyle: { backgroundColor },
      headerTitleAlign: 'left',
      headerTintColor: tintColor,
      headerTitleStyle: { color: foregroundColor, fontFamily: fonts.body },
    },
    theme,
    themes,
    tintColor,
  }
}
