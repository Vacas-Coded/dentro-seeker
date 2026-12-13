import { Stack } from 'expo-router/stack'

import { ShellUiHeaderRight } from '@/features/shell/ui/shell-ui-header-right'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiHeaderTitle } from '@/features/shell/ui/shell-ui-page-header'
import { useT } from '@/i18n/i18n'

export default function WalletLayout() {
  const t = useT()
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
          headerRight: () => <ShellUiHeaderRight />,
          headerTitle: () => (
            <ShellUiHeaderTitle
              foregroundColor={foregroundColor}
              icon="wallet-outline"
              tintColor={tintColor}
              title={t('Wallet')}
            />
          ),
          title: t('Wallet'),
        }}
      />
      <Stack.Screen
        name="activity"
        options={{
          headerRight: () => <ShellUiHeaderRight />,
          headerTitle: () => (
            <ShellUiHeaderTitle
              foregroundColor={foregroundColor}
              icon="time-outline"
              tintColor={tintColor}
              title={t('Activity')}
            />
          ),
          title: t('Activity'),
        }}
      />
      <Stack.Screen
        name="pay"
        options={{
          headerRight: () => <ShellUiHeaderRight />,
          headerTitle: () => (
            <ShellUiHeaderTitle
              foregroundColor={foregroundColor}
              icon="pie-chart-outline"
              tintColor={tintColor}
              title={t('What can pay')}
            />
          ),
          title: t('What can pay'),
        }}
      />
    </Stack>
  )
}
