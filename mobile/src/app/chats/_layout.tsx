import { ShellUiStackLayout } from '@/features/shell/ui/shell-ui-stack-layout'
import { tk } from '@/i18n/i18n'

// A chat opened from a listing or the event chat keeps the Chats list under it, so back lands on the list.
export const unstable_settings = { initialRouteName: 'index' }

export default function ChatsLayout() {
  return (
    <ShellUiStackLayout
      screens={[
        { name: 'index', title: tk('Chats'), icon: 'chatbubbles-outline' },
        { name: 'dm/[peer]', title: tk('Chat'), icon: 'chatbubble-outline' },
      ]}
    />
  )
}
