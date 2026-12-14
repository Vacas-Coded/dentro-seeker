import { ShellUiStackLayout } from '@/features/shell/ui/shell-ui-stack-layout'
import { tk } from '@/i18n/i18n'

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
