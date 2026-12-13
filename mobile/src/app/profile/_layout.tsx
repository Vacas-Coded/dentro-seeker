import { ShellUiStackLayout } from '@/features/shell/ui/shell-ui-stack-layout'
import { tk } from '@/i18n/i18n'

export default function ProfileLayout() {
  return (
    <ShellUiStackLayout
      screens={[
        { name: 'index', title: tk('Profile'), icon: 'person-circle-outline' },
        { name: 'settings', title: tk('Settings'), icon: 'settings-outline' },
        { name: 'messages', title: tk('Messages'), icon: 'chatbubbles-outline' },
        { name: 'dm/[peer]', title: tk('Chat'), icon: 'chatbubble-outline' },
      ]}
    />
  )
}
