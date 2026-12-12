import '../global.css'

import Ionicons from '@expo/vector-icons/Ionicons'
import type { ComponentProps } from 'react'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Tabs } from 'expo-router/js-tabs'
import { useAlertsWatcher } from '@/features/alerts/use-alerts-watcher'
import { AppProviders } from '@/features/core/data-access/app-providers'
import { OnboardingFeature } from '@/features/onboarding/onboarding-feature'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { colors, fonts } from '@/features/shell/theme'

type IconName = ComponentProps<typeof Ionicons>['name']

export default function Layout() {
  return (
    <AppProviders>
      <AppTabs />
      <OnboardingFeature />
    </AppProviders>
  )
}

function TabIcon({ color, focused, name }: { color: string; focused: boolean; name: IconName }) {
  const { tintColor } = useTheme()
  return <Ionicons color={focused ? tintColor : color} name={name} size={23} />
}

function AppTabs() {
  const insets = useSafeAreaInsets()
  const { borderColor, isDark, mutedColor, tintColor } = useTheme()
  useAlertsWatcher()

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: 'transparent' },
        tabBarActiveTintColor: isDark ? colors.tx : tintColor,
        tabBarHideOnKeyboard: true,
        tabBarInactiveTintColor: mutedColor,
        tabBarLabelStyle: { fontFamily: fonts.body, fontSize: 11.5, fontWeight: '600' },
        // Web .tabbar: translucent near-black bar, hairline top border, violet icon when active.
        tabBarStyle: {
          backgroundColor: isDark ? 'rgba(16,16,22,0.97)' : '#ffffff',
          borderTopColor: borderColor,
          height: 64 + insets.bottom,
          paddingTop: 6,
        },
      }}
    >
      <Tabs.Screen
        name="market"
        options={{
          tabBarIcon: ({ color, focused }) => (
            <TabIcon color={color as string} focused={focused} name={focused ? 'bag-handle' : 'bag-handle-outline'} />
          ),
          title: 'Market',
        }}
      />
      <Tabs.Screen
        name="tickets"
        options={{
          tabBarIcon: ({ color, focused }) => (
            <TabIcon color={color as string} focused={focused} name={focused ? 'ticket' : 'ticket-outline'} />
          ),
          title: 'Tickets',
        }}
      />
      <Tabs.Screen
        name="(wallet)"
        options={{
          tabBarIcon: ({ color, focused }) => (
            <TabIcon color={color as string} focused={focused} name={focused ? 'wallet' : 'wallet-outline'} />
          ),
          title: 'Wallet',
        }}
      />
      <Tabs.Screen
        name="tools"
        options={{
          tabBarIcon: ({ color, focused }) => (
            <TabIcon color={color as string} focused={focused} name={focused ? 'construct' : 'construct-outline'} />
          ),
          href: null,
          title: 'Tools',
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          tabBarIcon: ({ color, focused }) => (
            <TabIcon color={color as string} focused={focused} name={focused ? 'settings' : 'settings-outline'} />
          ),
          title: 'Settings',
        }}
      />
    </Tabs>
  )
}
