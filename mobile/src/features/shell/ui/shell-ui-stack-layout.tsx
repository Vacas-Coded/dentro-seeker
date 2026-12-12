import type Ionicons from '@expo/vector-icons/Ionicons'
import { Stack } from 'expo-router/stack'
import type { ComponentProps } from 'react'

import { DentroUiLogoBar } from '@/features/dentro/dentro-ui-kit'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiHeaderRight } from '@/features/shell/ui/shell-ui-header-right'
import { ShellUiHeaderTitle } from '@/features/shell/ui/shell-ui-page-header'
import { useT } from '@/i18n/i18n'

export type ShellStackScreen = {
  name: string
  title: string
  icon: ComponentProps<typeof Ionicons>['name']
  /** Show the Dentro logo (as in the web app's top bar) instead of icon + title. */
  logo?: boolean
}

/** Stack with the Dentro header (logo or icon tile + title, network badge + feedback button) for each screen. */
export function ShellUiStackLayout({ screens }: { screens: ShellStackScreen[] }) {
  const t = useT()
  const { foregroundColor, navigationHeaderOptions, tintColor } = useTheme()

  return (
    <Stack screenOptions={{ gestureEnabled: true, ...navigationHeaderOptions }}>
      {screens.map((s) => (
        <Stack.Screen
          key={s.name}
          name={s.name}
          options={{
            headerRight: () => <ShellUiHeaderRight />,
            headerTitle: () =>
              s.logo ? (
                <DentroUiLogoBar />
              ) : (
                <ShellUiHeaderTitle
                  foregroundColor={foregroundColor}
                  icon={s.icon}
                  tintColor={tintColor}
                  title={t(s.title)}
                />
              ),
            title: t(s.title),
          }}
        />
      ))}
    </Stack>
  )
}
