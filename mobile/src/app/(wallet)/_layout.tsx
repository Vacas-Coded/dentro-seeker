import { Stack } from 'expo-router/stack'

import { DentroUiNetworkBadge } from '@/features/dentro/dentro-ui-network-badge'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiHeaderTitle } from '@/features/shell/ui/shell-ui-page-header'

export default function WalletLayout() {
  const { foregroundColor, navigationHeaderOptions, tintColor } = useTheme()

  return (
    <Stack
      screenOptions={{
        gestureEnabled: true,
        ...navigationHeaderOptions,
      }}
    >
      <Stack.Screen
        name="index"
        options={{
          headerRight: () => <DentroUiNetworkBadge />,
          headerTitle: () => (
            <ShellUiHeaderTitle
              foregroundColor={foregroundColor}
              icon="wallet-outline"
              tintColor={tintColor}
              title="Dentro"
            />
          ),
          title: 'Dentro',
        }}
      />
      <Stack.Screen
        name="activity"
        options={{
          headerRight: () => <DentroUiNetworkBadge />,
          headerTitle: () => (
            <ShellUiHeaderTitle
              foregroundColor={foregroundColor}
              icon="time-outline"
              tintColor={tintColor}
              title="Activity"
            />
          ),
          title: 'Activity',
        }}
      />
      <Stack.Screen
        name="pay"
        options={{
          headerRight: () => <DentroUiNetworkBadge />,
          headerTitle: () => (
            <ShellUiHeaderTitle
              foregroundColor={foregroundColor}
              icon="pie-chart-outline"
              tintColor={tintColor}
              title="What can pay"
            />
          ),
          title: 'What can pay',
        }}
      />
    </Stack>
  )
}
