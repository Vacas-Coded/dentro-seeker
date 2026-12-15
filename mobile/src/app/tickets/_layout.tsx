import { ShellUiStackLayout } from '@/features/shell/ui/shell-ui-stack-layout'
import { useT } from '@/i18n/i18n'

// A ticket opened right after buying (from Market) keeps My tickets under it, so back and the Tickets tab land on the list
// (the push passes `{ withAnchor: true }`: expo-router only uses initialRouteName when asked).
export const unstable_settings = { initialRouteName: 'index' }

export default function TicketsLayout() {
  const t = useT()
  return (
    <ShellUiStackLayout
      screens={[
        { name: 'index', title: t('My tickets'), icon: 'ticket-outline' },
        { name: '[id]', title: t('Ticket'), icon: 'qr-code-outline' },
      ]}
    />
  )
}
