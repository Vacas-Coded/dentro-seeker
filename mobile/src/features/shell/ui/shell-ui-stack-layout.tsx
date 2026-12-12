import type Ionicons from '@expo/vector-icons/Ionicons'
import { Stack } from 'expo-router/stack'
import type { ComponentProps } from 'react'

import { DentroUiLogoBar } from '@/features/dentro/dentro-ui-kit'
import { DentroUiNetworkBadge } from '@/features/dentro/dentro-ui-network-badge'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiHeaderTitle } from '@/features/shell/ui/shell-ui-page-header'

export type ShellStackScreen = {
  name: string
  title: string
  icon: ComponentProps<typeof Ionicons>['name']
  /** Show the Dentro logo (as in the web app's top bar) instead of icon + title. */
  logo?: boolean
}

/** Stack with the Dentro header (logo or icon tile + title, network badge) for each screen. */
export function ShellUiStackLayout({ screens }: { screens: ShellStackScreen[] }) {
  const { foregroundColor, navigationHeaderOptions, tintColor } = useTheme()

  return (
    <Stack screenOptions={{ gestureEnabled: true, ...navigationHeaderOptions }}>
      {screens.map((s) => (
        <Stack.Screen
          key={s.name}
          name={s.name}
          options={{
            headerRight: () => <DentroUiNetworkBadge />,
            headerTitle: () =>
              s.logo ? (
                <DentroUiLogoBar />
              ) : (
                <ShellUiHeaderTitle
                  foregroundColor={foregroundColor}
                  icon={s.icon}
                  tintColor={tintColor}
                  title={s.title}
                />
              ),
            title: s.title,
          }}
        />
      ))}
    </Stack>
  )
}
