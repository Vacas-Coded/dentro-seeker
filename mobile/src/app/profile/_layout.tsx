import { ShellUiStackLayout } from '@/features/shell/ui/shell-ui-stack-layout'
import { tk } from '@/i18n/i18n'

// Profile stays under Wallet, Settings and What can pay, even when one of them is opened first from another tab: back
// lands on Profile, and Profile itself never shows a back arrow. expo-router only uses initialRouteName when the
// navigation asks for it, so links into this stack from other tabs pass `{ withAnchor: true }`.
export const unstable_settings = { initialRouteName: 'index' }

export default function ProfileLayout() {
  return (
    <ShellUiStackLayout
      screens={[
        { name: 'index', title: tk('Profile'), icon: 'person-circle-outline' },
        { name: 'settings', title: tk('Settings'), icon: 'settings-outline' },
        // Profile › Wallet (feedback bca2474b): the wallet screens moved here from the tab bar.
        { name: 'wallet', title: tk('Wallet'), icon: 'wallet-outline' },
        { name: 'activity', title: tk('Activity'), icon: 'time-outline' },
        { name: 'pay', title: tk('What can pay'), icon: 'pie-chart-outline' },
      ]}
    />
  )
}
