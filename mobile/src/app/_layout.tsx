import '../global.css'

import Ionicons from '@expo/vector-icons/Ionicons'
import type { ComponentProps } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Tabs } from 'expo-router/js-tabs'
import { useAlertsWatcher } from '@/features/alerts/use-alerts-watcher'
import { AppProviders } from '@/features/core/data-access/app-providers'
import { FeedbackFeatureSheet } from '@/features/feedback/feedback-feature-sheet'
import { OnboardingFeature } from '@/features/onboarding/onboarding-feature'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { colors, fonts } from '@/features/shell/theme'
import { useTicketReminders } from '@/features/tickets/use-ticket-reminders'
import { useLang, useT } from '@/i18n/i18n'

type IconName = ComponentProps<typeof Ionicons>['name']

export default function Layout() {
  // A language change remounts the tabs: texts computed by helpers (dates, item names, amounts) and cached by the React
  // Compiler come back in the new language too, not only the ones from useT().
  const lang = useLang()
  return (
    <AppProviders>
      <AppTabs key={lang} />
      <OnboardingFeature />
      <FeedbackFeatureSheet />
    </AppProviders>
  )
}

function TabIcon({ color, focused, name }: { color: string; focused: boolean; name: IconName }) {
  const { tintColor } = useTheme()
  return <Ionicons color={focused ? tintColor : color} name={name} size={23} />
}

/** Middle tab (feedback e1c332b5): a filled violet button so selling is one tap from anywhere. */
function SellTabIcon({ focused }: { focused: boolean }) {
  const { tintColor } = useTheme()
  return (
    <View
      style={{
        alignItems: 'center',
        backgroundColor: tintColor,
        borderRadius: 999,
        height: 30,
        justifyContent: 'center',
        opacity: focused ? 1 : 0.9,
        width: 42,
      }}
    >
      <Ionicons color="#ffffff" name="add" size={22} />
    </View>
  )
}

function AppTabs() {
  const t = useT()
  const insets = useSafeAreaInsets()
  const { borderColor, isDark, mutedColor, tintColor } = useTheme()
  useAlertsWatcher()
  useTicketReminders()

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
          title: t('Market'),
        }}
      />
      <Tabs.Screen
        name="tickets"
        options={{
          tabBarIcon: ({ color, focused }) => (
            <TabIcon color={color as string} focused={focused} name={focused ? 'ticket' : 'ticket-outline'} />
          ),
          title: t('Tickets'),
        }}
      />
      <Tabs.Screen
        name="sell"
        options={{
          tabBarAccessibilityLabel: t('Sell'),
          tabBarIcon: ({ focused }) => <SellTabIcon focused={focused} />,
          title: t('Sell'),
        }}
      />
      {/* Chats instead of Wallet (feedback bca2474b): the wallet now opens from Profile › Wallet. */}
      <Tabs.Screen
        name="chats"
        options={{
          tabBarIcon: ({ color, focused }) => (
            <TabIcon color={color as string} focused={focused} name={focused ? 'chatbubbles' : 'chatbubbles-outline'} />
          ),
          title: t('Chats'),
        }}
      />
      <Tabs.Screen name="index" options={{ href: null }} />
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
        name="profile"
        options={{
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              color={color as string}
              focused={focused}
              name={focused ? 'person-circle' : 'person-circle-outline'}
            />
          ),
          title: t('Profile'),
        }}
      />
    </Tabs>
  )
}
